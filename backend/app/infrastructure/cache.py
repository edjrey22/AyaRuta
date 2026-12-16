"""Caché distribuida (patrón cache-aside) con Redis y respaldo en memoria.

- Claves versionadas por espacio de nombres: invalidar = incrementar la versión (O(1)).
- TTL corto para datos de tráfico (cambian cada minuto).
- Si Redis cae, la API sigue respondiendo (degradación elegante, se calcula sin caché).
"""
from __future__ import annotations

import json
import threading
import time
from collections.abc import Callable
from typing import Any

try:
    import redis
except ImportError:  # pragma: no cover
    redis = None


class MemoryBackend:
    def __init__(self):
        self._d: dict[str, tuple[float, str]] = {}
        self._lock = threading.Lock()

    def get(self, k: str) -> str | None:
        with self._lock:
            v = self._d.get(k)
            if not v:
                return None
            if v[0] and v[0] < time.time():
                self._d.pop(k, None)
                return None
            return v[1]

    def set(self, k: str, v: str, ex: int | None = None) -> None:
        with self._lock:
            self._d[k] = ((time.time() + ex) if ex else 0, v)

    def incr(self, k: str) -> int:
        with self._lock:
            cur = int(self._d.get(k, (0, "0"))[1]) + 1
            self._d[k] = (0, str(cur))
            return cur

    def delete(self, k: str) -> None:
        with self._lock:
            self._d.pop(k, None)

    def ping(self) -> bool:
        return True


class Cache:
    def __init__(self, backend: Any, prefix: str = "ayaruta"):
        self.backend = backend
        self.prefix = prefix
        self.hits = 0
        self.misses = 0
        self.errors = 0

    @classmethod
    def from_url(cls, url: str | None) -> Cache:
        if url and redis is not None:
            return cls(redis.Redis.from_url(url, decode_responses=True, socket_timeout=0.5))
        return cls(MemoryBackend())

    def _ver(self, ns: str) -> str:
        try:
            v = self.backend.get(f"{self.prefix}:v:{ns}")
            return v or "0"
        except Exception:  # noqa: BLE001
            self.errors += 1
            return "0"

    def key(self, ns: str, *parts: Any) -> str:
        return ":".join([self.prefix, ns, self._ver(ns), *map(str, parts)])

    def get_json(self, key: str) -> Any | None:
        try:
            raw = self.backend.get(key)
        except Exception:  # noqa: BLE001
            self.errors += 1
            return None
        if raw is None:
            self.misses += 1
            return None
        self.hits += 1
        return json.loads(raw)

    def set_json(self, key: str, value: Any, ttl_s: int) -> None:
        try:
            self.backend.set(key, json.dumps(value, default=str), ex=ttl_s)
        except Exception:  # noqa: BLE001
            self.errors += 1

    def get_or_set(self, ns: str, parts: tuple, ttl_s: int, compute: Callable[[], Any]) -> tuple[Any, bool]:
        """Devuelve (valor, hit)."""
        k = self.key(ns, *parts)
        v = self.get_json(k)
        if v is not None:
            return v, True
        v = compute()
        self.set_json(k, v, ttl_s)
        return v, False

    def invalidate(self, ns: str) -> None:
        try:
            self.backend.incr(f"{self.prefix}:v:{ns}")
        except Exception:  # noqa: BLE001
            self.errors += 1

    def count_in_window(self, key: str, window_s: int) -> int:
        """Contador con expiración (ventana fija) para el limitador de tasa; 0 si la caché falla."""
        k = f"{self.prefix}:{key}"
        try:
            n = int(self.backend.incr(k))
            if n == 1 and hasattr(self.backend, "expire"):
                self.backend.expire(k, window_s + 1)
            return n
        except Exception:  # noqa: BLE001
            self.errors += 1
            return 0

    def healthy(self) -> bool:
        try:
            return bool(self.backend.ping())
        except Exception:  # noqa: BLE001
            return False

    def stats(self) -> dict:
        total = self.hits + self.misses
        return {"hits": self.hits, "misses": self.misses, "errors": self.errors,
                "hit_ratio": round(self.hits / total, 3) if total else 0.0}
