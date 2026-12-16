"""IA semántica (módulo M4): interpretación de avisos viales en texto libre.

Este módulo es dominio puro: define el resultado (`ParsedAlert`), el puerto `AlertExtractor`
(patrón Strategy) y la estrategia base `RuleBasedExtractor` (reglas léxicas + gazetteer de vías del
AMA, siempre disponible y sin red). Las estrategias que dependen de servicios externos (LLM local con
Ollama) viven en `app/infrastructure/semantic/` y cumplen el mismo puerto.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import asdict, dataclass
from datetime import datetime, time, timedelta
from typing import Protocol
from zoneinfo import ZoneInfo

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "cierre": ["cierre", "cerrad", "bloque", "clausur", "restring", "no habra pase", "interrump"],
    "marcha": ["marcha", "moviliz", "protesta", "paro", "plantón", "planton", "huelga"],
    "obra": ["obra", "trabajos", "reparacion", "asfalt", "pavimenta", "mantenimiento", "zanja"],
    "evento": ["pasacalle", "procesion", "festividad", "desfile", "corso", "semana santa",
               "carnaval", "feria", "concierto", "ceremonia"],
    "accidente": ["accidente", "choque", "colision", "volcadura", "atropello", "despiste"],
}
BASE_SEVERITY = {"cierre": 1.0, "marcha": 0.8, "evento": 0.7, "obra": 0.6, "accidente": 0.7, "otro": 0.3}
LOCAL_TZ = ZoneInfo("America/Lima")  # las horas de los avisos se expresan en hora local
PARTIAL_HINTS = ["parcial", "un carril", "media calzada", "un solo carril", "restringido"]
TOTAL_HINTS = ["total", "cierre completo", "sin pase", "no habra pase", "cerrado al transito"]

# Gazetteer: vías principales del Área Metropolitana de Ayacucho (deben coincidir con road_edges.name)
GAZETTEER = [
    "Jr. 28 de Julio", "Jr. Asamblea", "Jr. Lima", "Jr. Callao", "Jr. Bellido",
    "Jr. 9 de Diciembre", "Jr. Garcilaso de la Vega", "Jr. Libertad", "Jr. Grau",
    "Av. Mariscal Cáceres", "Av. Independencia", "Av. Ramón Castilla", "Av. Cusco",
    "Av. Arenales", "Av. Javier Pérez de Cuéllar", "Av. Del Ejército", "Av. Manco Cápac",
    "Plaza de Armas", "Ovalo de la Magdalena",
]


def normalize(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(ch for ch in t if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", t).strip()


def _street_core(name: str) -> str:
    n = normalize(name)
    return re.sub(r"^(jr\.?|jiron|av\.?|avenida|calle|psje\.?|pasaje)\s+", "", n)


_TIME_RE = re.compile(
    r"(?:desde|de|a partir de)\s+las?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|h|horas)?"
    r"(?:.*?(?:hasta|a)\s+las?\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|h|horas)?)?"
)


@dataclass
class ParsedAlert:
    category: str
    severity: float
    location_text: str
    starts_at: datetime | None
    ends_at: datetime | None
    confidence: float
    extractor: str = "reglas"

    def to_dict(self) -> dict:
        d = asdict(self)
        for k in ("starts_at", "ends_at"):
            d[k] = d[k].isoformat() if d[k] else None
        return d


class AlertExtractor(Protocol):
    def extract(self, text: str, now: datetime) -> ParsedAlert: ...


def _to_hour(h: str, m: str | None, ampm: str | None) -> time:
    hh, mm = int(h), int(m or 0)
    if ampm and ampm.startswith("p") and hh < 12:
        hh += 12
    if ampm and ampm.startswith("a") and hh == 12:
        hh = 0
    return time(min(hh, 23), min(mm, 59))


class RuleBasedExtractor:
    def __init__(self, gazetteer: list[str] | None = None):
        self.gazetteer = gazetteer or GAZETTEER
        self._cores = [(g, _street_core(g)) for g in self.gazetteer]

    def category(self, t: str) -> tuple[str, int]:
        scores = {c: sum(1 for k in kws if k in t) for c, kws in CATEGORY_KEYWORDS.items()}
        best = max(scores, key=lambda c: scores[c])
        return (best, scores[best]) if scores[best] > 0 else ("otro", 0)

    def location(self, t: str) -> str:
        found = [g for g, core in self._cores if core and core in t]
        # prioriza la coincidencia más larga (p. ej. "28 de julio" frente a "julio")
        found.sort(key=lambda g: -len(g))
        return found[0] if found else ""

    def times(self, t: str, now: datetime) -> tuple[datetime | None, datetime | None]:
        m = _TIME_RE.search(t)
        if not m:
            return None, None
        local = now.astimezone(LOCAL_TZ) if now.tzinfo else now.replace(tzinfo=LOCAL_TZ)
        day = local.date() + (timedelta(days=1) if "manana" in t else timedelta(0))
        start = datetime.combine(day, _to_hour(m.group(1), m.group(2), m.group(3)), LOCAL_TZ)
        end = None
        if m.group(4):
            end = datetime.combine(day, _to_hour(m.group(4), m.group(5), m.group(6)), LOCAL_TZ)
            if end <= start:
                end += timedelta(days=1)
        return start, end

    def extract(self, text: str, now: datetime) -> ParsedAlert:
        t = normalize(text)
        cat, hits = self.category(t)
        sev = BASE_SEVERITY[cat]
        if any(h in t for h in PARTIAL_HINTS):
            sev = min(sev, 0.5)
        elif any(h in t for h in TOTAL_HINTS):
            sev = 1.0
        loc = self.location(t)
        start, end = self.times(t, now)
        conf = 0.35 + 0.2 * min(hits, 2) + (0.15 if loc else 0) + (0.1 if start else 0)
        return ParsedAlert(cat, round(sev, 2), loc, start, end, round(min(conf, 0.95), 2))
