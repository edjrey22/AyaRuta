from datetime import UTC, datetime

import pytest

from app.domain.semantic.extraction import RuleBasedExtractor, normalize
from app.infrastructure.semantic.ollama import OllamaExtractor, build_extractor

pytestmark = pytest.mark.unit
NOW = datetime(2027, 4, 10, 8, 0, tzinfo=UTC)
X = RuleBasedExtractor()


def test_normalize_removes_accents_and_case():
    assert normalize("  Av. Mariscal  CÁCERES ") == "av. mariscal caceres"


@pytest.mark.parametrize("text,cat", [
    ("Cierre total del Jr. 28 de Julio por trabajos de la municipalidad", "cierre"),
    ("Marcha de transportistas por la Av. Independencia", "marcha"),
    ("Obras de asfaltado en la Av. Cusco", "obra"),
    ("Pasacalle por Semana Santa en el Jr. Asamblea", "evento"),
    ("Choque entre mototaxi y combi en la Av. Arenales", "accidente"),
    ("Hoy hace buen clima en Huamanga", "otro"),
])
def test_category(text, cat):
    assert X.extract(text, NOW).category == cat


def test_location_uses_gazetteer():
    assert X.extract("Procesión por el jr 28 de julio", NOW).location_text == "Jr. 28 de Julio"


def test_partial_closure_lowers_severity():
    p = X.extract("Cierre parcial de un carril en la Av. Mariscal Cáceres", NOW)
    assert p.severity == 0.5


def test_total_closure_is_one():
    assert X.extract("Marcha con cierre total en la Av. Cusco", NOW).severity == 1.0


def test_time_window_extraction():
    p = X.extract("Pasacalle en Jr. Lima desde las 3 pm hasta las 6 pm", NOW)
    assert p.starts_at.hour == 15 and p.ends_at.hour == 18


def test_time_window_crossing_midnight():
    p = X.extract("Obra en Av. Cusco desde las 22:00 hasta las 5:00", NOW)
    assert p.ends_at > p.starts_at


def test_confidence_grows_with_evidence():
    weak = X.extract("algo pasa", NOW).confidence
    strong = X.extract("Cierre total del Jr. Lima desde las 9 am", NOW).confidence
    assert strong > weak


def test_build_extractor_without_llm_is_rules():
    assert isinstance(build_extractor(None, "m"), RuleBasedExtractor)


def test_ollama_falls_back_to_rules_when_unreachable():
    ex = OllamaExtractor("http://127.0.0.1:9", "m", X, timeout_s=0.2)
    p = ex.extract("Cierre total del Jr. Lima", NOW)
    assert p.extractor == "reglas" and p.category == "cierre"
