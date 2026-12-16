"""Clasificador de texto Naive Bayes multinomial (inferencia en Python puro) — spec 008.

Los parámetros se entrenan fuera de línea con `scripts/entrenar_clasificador_avisos.py` sobre publicaciones
reales de tránsito; aquí solo se calcula la probabilidad posterior de cada clase.
"""
from __future__ import annotations

import math
import re
from dataclasses import dataclass

from app.domain.semantic.extraction import normalize

_NON_WORD = re.compile(r"[^a-z0-9ñ ]+")


def tokenize(text: str, stopwords: set[str] | frozenset[str] = frozenset()) -> list[str]:
    """Unigramas y bigramas sobre el texto normalizado (minúsculas, sin tildes ni signos)."""
    words = [w for w in _NON_WORD.sub(" ", normalize(text)).split() if w not in stopwords and len(w) > 1]
    return words + [f"{a}_{b}" for a, b in zip(words, words[1:], strict=False)]


@dataclass
class NaiveBayesTask:
    classes: list[str]
    log_prior: list[float]
    log_prob: list[list[float]]  # [clase][término]

    def posterior(self, term_ids: list[int]) -> dict[str, float]:
        scores = [p + sum(row[j] for j in term_ids) for p, row in zip(self.log_prior, self.log_prob, strict=True)]
        m = max(scores)
        exp = [math.exp(s - m) for s in scores]
        z = sum(exp)
        return {c: e / z for c, e in zip(self.classes, exp, strict=True)}


class TextIncidentClassifier:
    def __init__(self, vocabulary: list[str], stopwords: list[str], tasks: dict[str, NaiveBayesTask]):
        self.vocab = {t: i for i, t in enumerate(vocabulary)}
        self.stop = frozenset(stopwords)
        self.tasks = tasks

    def _ids(self, text: str) -> list[int]:
        return [self.vocab[t] for t in tokenize(text, self.stop) if t in self.vocab]

    def incident_probability(self, text: str) -> float:
        return self.tasks["incidente"].posterior(self._ids(text)).get("si", 0.0)

    def incident_type(self, text: str) -> tuple[str, float]:
        post = self.tasks["tipo"].posterior(self._ids(text))
        best = max(post, key=lambda c: post[c])
        return best, post[best]
