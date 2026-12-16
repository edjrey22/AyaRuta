"""Regla de dependencias de la arquitectura limpia: las capas internas no conocen a las externas.

domain  <-  application  <-  infrastructure / presentation  <-  bootstrap / main
"""
import ast
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

APP = Path(__file__).resolve().parents[2] / "app"
FORBIDDEN = {
    "domain": ("app.application", "app.infrastructure", "app.presentation", "app.bootstrap", "app.main",
               "fastapi", "sqlalchemy", "redis", "httpx", "jose", "bcrypt", "pydantic"),
    "application": ("app.infrastructure", "app.presentation", "app.bootstrap", "app.main",
                    "fastapi", "sqlalchemy", "redis", "httpx", "jose", "bcrypt"),
    "infrastructure": ("app.presentation", "app.main", "fastapi"),
}


def _imports(path: Path) -> set[str]:
    out = set()
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            out |= {a.name for a in node.names}
        elif isinstance(node, ast.ImportFrom) and node.module:
            out.add(node.module)
    return out


@pytest.mark.parametrize("layer", sorted(FORBIDDEN))
def test_layer_does_not_depend_on_outer_layers(layer):
    violations = [f"{f.relative_to(APP)} -> {imp}" for f in (APP / layer).rglob("*.py") for imp in _imports(f)
                  if any(imp == p or imp.startswith(p + ".") for p in FORBIDDEN[layer])]
    assert violations == []


def test_routers_only_talk_to_use_cases():
    """La presentación no accede a la base de datos ni a los repositorios directamente."""
    routers = APP / "presentation" / "http" / "routers"
    bad = [f"{f.name} -> {imp}" for f in routers.glob("*.py") for imp in _imports(f)
           if imp.startswith(("app.infrastructure.persistence.repositories", "app.infrastructure.persistence.models"))]
    assert bad == []
