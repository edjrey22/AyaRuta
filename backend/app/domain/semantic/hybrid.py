"""Estrategia híbrida: reglas + clasificador estadístico entrenado con datos reales (spec 008).

Decorador sobre cualquier `AlertExtractor`: conserva la ubicación y las horas que extraen las reglas.
Las reglas están ajustadas al vocabulario de Ayacucho; el clasificador se entrenó con publicaciones de
Panamá, cuyo léxico difiere (p. ej. «tranque»). Por eso el clasificador:
  1. solo **refuerza** la confianza cuando las reglas ya reconocieron una categoría; y
  2. **decide** la categoría y pesa la mitad de la confianza cuando las reglas no reconocen ninguna.
"""
from __future__ import annotations

from dataclasses import replace
from datetime import datetime

from app.domain.semantic.classifier import TextIncidentClassifier
from app.domain.semantic.extraction import AlertExtractor, ParsedAlert

# tipo del clasificador -> (categoría del dominio, severidad)
TYPE_TO_CATEGORY = {"accidente": ("accidente", 0.7), "obstaculo": ("cierre", 0.5), "peligro": ("otro", 0.4)}
BOOST = 0.1  # refuerzo máximo cuando las reglas ya reconocieron la categoría
MIN_INCIDENT_PROB = 0.5


class HybridExtractor:
    def __init__(self, base: AlertExtractor, classifier: TextIncidentClassifier):
        self.base, self.classifier = base, classifier

    def extract(self, text: str, now: datetime) -> ParsedAlert:
        parsed = self.base.extract(text, now)
        p_inc = self.classifier.incident_probability(text)
        category, severity = parsed.category, parsed.severity
        if category != "otro":
            confidence = parsed.confidence + BOOST * p_inc
        else:
            if p_inc >= MIN_INCIDENT_PROB:
                kind, _ = self.classifier.incident_type(text)
                category, severity = TYPE_TO_CATEGORY[kind]
            confidence = 0.5 * parsed.confidence + 0.5 * p_inc
        confidence = min(0.95, confidence)
        return replace(parsed, category=category, severity=severity, confidence=round(confidence, 2),
                       extractor=f"{parsed.extractor}+nb")
