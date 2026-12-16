"""Configuración centralizada (12-factor): todo se lee de variables de entorno."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="AYARUTA_", extra="ignore")

    app_name: str = "AyaRuta API"
    environment: str = "development"  # development | staging | production | test
    # Base de datos: escritura (primaria) y lectura (réplica). Si no hay réplica, se usa la primaria.
    database_url: str = "sqlite:///./ayaruta.db"
    database_read_url: str | None = None
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_transaction_pooler: bool = False  # true con el pooler de Supabase (puerto 6543)
    # Caché distribuida
    redis_url: str | None = None  # p. ej. redis://redis:6379/0 ; None => caché en memoria
    cache_ttl_heatmap_s: int = 60
    cache_ttl_route_s: int = 30
    cache_ttl_forecast_s: int = 120
    # Seguridad
    jwt_secret: str = "cambie-este-secreto-en-produccion"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24
    rate_limit_per_minute: int = 120
    cors_origins: list[str] = ["*"]
    # Modelo de dominio (tesis, apartado 2.5.9 y ecuación 8)
    bpr_alpha: float = 0.15
    bpr_beta: float = 4.0
    alert_penalty_lambda: float = 2.0
    saturation_threshold: float = 0.85  # v/c a partir del cual una arista se considera saturada
    h3_resolution: int = 10
    # IA semántica: LLM local opcional (Ollama). Si no se define, se usa el extractor por reglas.
    ollama_url: str | None = None
    ollama_model: str = "qwen2.5:7b"
    seed_on_startup: bool = True
    # Pronóstico (spec 007): "ridge" (entrenado con LargeST) o "blend" (mezcla estacional base)
    forecast_model: str = "ridge"
    # Clima para la capacidad: "openmeteo" (en vivo + respaldo), "climatologia" o "none"
    weather_source: str = "climatologia"
    # IA semántica: combinar las reglas con el clasificador entrenado con avisos reales (spec 008)
    semantic_classifier: bool = True
    # Red vial a cargar en una base vacía: "malla" (7×7 de demostración y pruebas) o "ama" (red real OSM)
    seed_network: str = "malla"


@lru_cache
def get_settings() -> Settings:
    return Settings()
