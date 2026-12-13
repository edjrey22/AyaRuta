import fakeredis
import pytest

from app.core.security import create_access_token, decode_token, hash_password, verify_password
from app.services.cache import Cache, MemoryBackend

pytestmark = pytest.mark.unit


@pytest.fixture(params=["memory", "redis"])
def cache(request):
    return Cache(MemoryBackend()) if request.param == "memory" else Cache(
        fakeredis.FakeRedis(decode_responses=True))


def test_cache_aside_hit_after_miss(cache):
    calls = []
    f = lambda: calls.append(1) or {"v": 1}  # noqa: E731
    v1, hit1 = cache.get_or_set("ns", ("a",), 60, f)
    v2, hit2 = cache.get_or_set("ns", ("a",), 60, f)
    assert (hit1, hit2) == (False, True) and v1 == v2 and len(calls) == 1
    assert cache.stats()["hit_ratio"] == 0.5


def test_invalidation_by_version(cache):
    cache.get_or_set("ns", (), 60, lambda: 1)
    cache.invalidate("ns")
    _, hit = cache.get_or_set("ns", (), 60, lambda: 2)
    assert hit is False


def test_memory_ttl_expires(monkeypatch):
    import app.services.cache as mod
    b = MemoryBackend()
    t = [1000.0]
    monkeypatch.setattr(mod.time, "time", lambda: t[0])
    b.set("k", "v", ex=10)
    assert b.get("k") == "v"
    t[0] += 11
    assert b.get("k") is None


class Broken:
    def __getattr__(self, _):
        def boom(*a, **k):
            raise ConnectionError("redis caído")
        return boom


def test_cache_degrades_gracefully_when_backend_fails():
    c = Cache(Broken())
    v, hit = c.get_or_set("ns", (), 60, lambda: 42)
    assert v == 42 and hit is False and c.errors > 0 and not c.healthy()


def test_password_hashing():
    h = hash_password("Secreta#123")
    assert verify_password("Secreta#123", h) and not verify_password("otra", h)


def test_jwt_roundtrip_and_tampering():
    tok = create_access_token("7")
    assert decode_token(tok) == "7"
    assert decode_token(tok[:-2] + "xx") is None
    assert decode_token(create_access_token("7", expires_minutes=-1)) is None
