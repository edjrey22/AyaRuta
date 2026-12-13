"""Prueba de contrato (SDD): la API implementada debe cumplir specs/openapi.yaml."""
from pathlib import Path

import pytest
import yaml

pytestmark = pytest.mark.integration
SPEC = Path(__file__).resolve().parents[3] / "specs" / "openapi.yaml"


def test_every_specified_operation_is_implemented(client):
    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    impl = client.get("/openapi.json").json()["paths"]
    missing = [f"{m.upper()} {p}" for p, ops in spec["paths"].items() for m in ops
               if m in {"get", "post", "patch", "delete", "put"} and m not in impl.get(p, {})]
    assert not missing, f"Operaciones especificadas sin implementar: {missing}"


def test_specified_status_codes_exist(client):
    spec = yaml.safe_load(SPEC.read_text(encoding="utf-8"))
    impl = client.get("/openapi.json").json()["paths"]
    for p, ops in spec["paths"].items():
        for m, op in ops.items():
            if m not in impl.get(p, {}):
                continue
            ok = [c for c in op["responses"] if c.startswith("2")]
            assert any(c in impl[p][m]["responses"] for c in ok), f"{m} {p}: {ok}"
