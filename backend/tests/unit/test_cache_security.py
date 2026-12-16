import fakeredis
import pytest

from app.infrastructure.cache import Cache, MemoryBackend
from app.infrastructure.security import BcryptPasswordHasher, JwtTokenService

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
    import app.infrastructure.cache as mod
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
    hasher = BcryptPasswordHasher()
    h = hasher.hash("Secreta#123")
    assert hasher.verify("Secreta#123", h) and not hasher.verify("otra", h)
    assert not hasher.verify("x", "no-es-un-hash")


def test_jwt_roundtrip_and_tampering():
    jwt = JwtTokenService("secreto-de-prueba")
    tok = jwt.issue("7")
    assert jwt.subject_of(tok) == "7"
    assert jwt.subject_of(tok[:-2] + "xx") is None
    assert jwt.subject_of(jwt.issue("7", expires_minutes=-1)) is None
    assert JwtTokenService("otro-secreto").subject_of(tok) is None
