"""Carga el clasificador de avisos entrenado (JSON) como objeto del dominio."""
import json
from functools import lru_cache
from pathlib import Path

from app.domain.semantic.classifier import NaiveBayesTask, TextIncidentClassifier

MODEL = Path(__file__).resolve().parents[1] / "models" / "clasificador_avisos.json"


@lru_cache
def load_classifier(path: Path = MODEL) -> TextIncidentClassifier:
    d = json.loads(path.read_text(encoding="utf-8"))
    tasks = {name: NaiveBayesTask(t["clases"], t["log_prior"], t["log_prob"]) for name, t in d["tareas"].items()}
    return TextIncidentClassifier(d["vocabulario"], d["palabras_vacias"], tasks)
