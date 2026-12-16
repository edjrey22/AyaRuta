"""Spec 006: construcción de la red vial real a partir de GeoJSON de OSM."""
import pytest

from app.infrastructure.seed.red_builder import build_network

pytestmark = pytest.mark.unit


def _road(coords, clase="residential", oneway=False, vmax=None, name="Jr. Prueba"):
    return {"geometry": {"type": "LineString", "coordinates": coords},
            "properties": {"nombre": name, "clase": clase, "sentido_unico": oneway,
                           "vel_max_kmh": vmax, "ubigeo": "050101"}}


def _pt(lon, lat):
    return {"geometry": {"type": "Point", "coordinates": [lon, lat]}, "properties": {}}


# Vía horizontal A-B-C de 3 vértices cruzada en B por una vía vertical D-B-E
A, B, C = [-74.226, -13.160], [-74.225, -13.160], [-74.224, -13.160]
D, E = [-74.225, -13.161], [-74.225, -13.159]


def test_build_network_splits_at_intersections():
    red = build_network([_road([A, B, C]), _road([D, B, E])], [_pt(*B)])
    assert len(red["nodes"]) == 5  # A, B, C, D, E
    assert len(red["edges"]) == 8  # 4 tramos × 2 sentidos
    lengths = sorted({e[4] for e in red["edges"]})
    assert 105 < lengths[0] < 112  # ≈ 0,001° de longitud o latitud


def test_build_network_oneway_and_speed():
    red = build_network([_road([A, B], clase="trunk", oneway=True, vmax=35), _road([B, C]),
                         _road([C, E, A])], [], largest_component=False)
    trunk = [e for e in red["edges"] if e[6] == 2000]
    assert len(trunk) == 1 and trunk[0][5] == 35.0  # sentido único y velocidad OSM
    assert trunk[0][7] == 2 and trunk[0][8] == "Ayacucho"
    res = [e for e in red["edges"] if e[6] == 600]
    assert len(res) == 4 and all(e[5] == 25 for e in res)


def test_build_network_marks_signals():
    red = build_network([_road([A, B, C])], [_pt(*B)], signals=[(-13.16005, -74.22501), (-13.17, -74.3)])
    sig = [n for n in red["nodes"] if n[3]]
    assert len(sig) == 1 and abs(sig[0][1] - (-13.160)) < 1e-6 and abs(sig[0][2] - (-74.225)) < 1e-6


def test_largest_component_drops_unreachable_dead_end():
    red = build_network([_road([A, B, C]), _road([D, B], oneway=True)], [_pt(*B)])
    assert len(red["nodes"]) == 3  # D solo tiene salida: no es fuertemente conexo
