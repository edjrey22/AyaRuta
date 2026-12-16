"""Estrategia de IA semántica con un LLM local de pesos abiertos (Ollama: Llama/Qwen).

Implementa el puerto `AlertExtractor` del dominio y cae a la estrategia por reglas ante cualquier
fallo (decorador con respaldo: tolerancia a fallos, principio 5 de la constitución).
"""
from __future__ import annotations

import json
from datetime import datetime

import httpx

from app.domain.semantic.extraction import BASE_SEVERITY, AlertExtractor, ParsedAlert, RuleBasedExtractor


class OllamaExtractor:
    """Usa un LLM local; cae al extractor por reglas ante cualquier fallo (tolerancia a fallos)."""

    PROMPT = (
        "Eres un analista de tránsito de Ayacucho. Extrae del aviso un JSON con las claves "
        "category (cierre|marcha|obra|evento|accidente|otro), severity (0-1), location_text "
        "(vía exacta), start_hhmm, end_hhmm. Responde solo JSON.\nAviso: {text}"
    )

    def __init__(self, url: str, model: str, fallback: AlertExtractor, timeout_s: float = 8.0):
        self.url, self.model, self.fallback, self.timeout_s = url.rstrip("/"), model, fallback, timeout_s

    def extract(self, text: str, now: datetime) -> ParsedAlert:
        base = self.fallback.extract(text, now)
        try:
            r = httpx.post(
                f"{self.url}/api/generate",
                json={"model": self.model, "prompt": self.PROMPT.format(text=text),
                      "stream": False, "format": "json"},
                timeout=self.timeout_s,
            )
            r.raise_for_status()
            data = json.loads(r.json()["response"])
            cat = data.get("category", base.category)
            if cat not in BASE_SEVERITY:
                cat = base.category
            sev = float(data.get("severity", base.severity))
            return ParsedAlert(
                cat, max(0.0, min(1.0, sev)), data.get("location_text") or base.location_text,
                base.starts_at, base.ends_at, max(base.confidence, 0.8), "llm",
            )
        except Exception:  # noqa: BLE001 - cualquier fallo del LLM degrada a reglas
            return base


def build_extractor(ollama_url: str | None, model: str,
                    gazetteer: list[str] | None = None) -> AlertExtractor:
    """Fábrica: elige la estrategia según la configuración (abierto a nuevas estrategias, OCP)."""
    rules = RuleBasedExtractor(gazetteer)
    return OllamaExtractor(ollama_url, model, rules) if ollama_url else rules
