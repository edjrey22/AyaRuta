"""Spec 008: clasificador de avisos entrenado con publicaciones reales y estrategia híbrida."""
import json
from datetime import UTC, datetime

import pytest

from app.domain.semantic.classifier import NaiveBayesTask, TextIncidentClassifier, tokenize
from app.domain.semantic.extraction import RuleBasedExtractor
from app.domain.semantic.hybrid import HybridExtractor
from app.infrastructure.semantic.classifier_loader import MODEL, load_classifier
from app.infrastructure.semantic.ollama import build_extractor

pytestmark = pytest.mark.unit
NOW = datetime(2026, 12, 16, 15, 0, tzinfo=UTC)
GAZ = ["Jirón Libertad", "Avenida Independencia"]


def test_tokenize_normalizes_and_builds_bigrams():
    assert tokenize("¡Tránsito LENTO en la vía!", {"la", "en"}) == ["transito", "lento", "via", "transito_lento",
                                                                    "lento_via"]


def test_trained_classifier_beats_majority_baseline():
    res = json.loads((MODEL.parents[3].parent / "docs" / "resultados" / "clasificador_avisos.json")
                     .read_text(encoding="utf-8"))
    for task in ("incidente", "tipo"):
        r = res["tareas"][task]
        assert r["prueba"]["f1_macro"] > r["prueba_linea_base_mayoritaria"]["f1_macro"] + 0.3


def test_real_classifier_separates_incident_from_chatter():
    c = load_classifier()
    assert c.incident_probability("Tránsito lento por accidente de moto en la avenida") > 0.8
    assert c.incident_probability("Feliz cumpleaños a mi mamá, te quiero mucho") < 0.2


def _toy():
    task = NaiveBayesTask(["no", "si"], [-0.69, -0.69], [[-1.0, -3.0], [-3.0, -1.0]])
    tipo = NaiveBayesTask(["accidente", "obstaculo", "peligro"], [-1.1] * 3,
                          [[-3.0, -1.0], [-1.0, -3.0], [-2.0, -2.0]])
    return TextIncidentClassifier(["hola", "tranque"], [], {"incidente": task, "tipo": tipo})


def test_hybrid_assigns_category_when_rules_do_not():
    ex = HybridExtractor(RuleBasedExtractor(GAZ), _toy())
    p = ex.extract("tranque tranque en la avenida Independencia", NOW)
    assert p.category == "accidente" and p.extractor == "reglas+nb"  # 'tranque' es accidente en el modelo de juguete


def test_hybrid_only_boosts_when_rules_recognize_category():
    rules = RuleBasedExtractor(GAZ)
    text = "Cierre total del Jr. Libertad por obras desde las 4 pm"
    base = rules.extract(text, NOW)
    p = HybridExtractor(rules, _toy()).extract(text, NOW)
    assert p.category == base.category and base.confidence <= p.confidence <= base.confidence + 0.1


def test_hybrid_lowers_confidence_of_non_incident_text():
    p = build_extractor(None, "m", GAZ, load_classifier()).extract("Feliz cumpleaños a mi mamá", NOW)
    assert p.category == "otro" and p.confidence < 0.5  # quedará pendiente de revisión
