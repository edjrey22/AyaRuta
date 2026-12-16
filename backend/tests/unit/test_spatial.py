import h3
import pytest

from app.domain.traffic.spatial import (
    cell_of,
    classify_z,
    clusters_from_labels,
    dbscan,
    getis_ord_gi_star,
)

pytestmark = pytest.mark.unit
PLAZA = (-13.16314, -74.22436)


def test_cell_of_returns_valid_h3_at_resolution():
    c = cell_of(*PLAZA, 9)
    assert h3.is_valid_cell(c) and h3.get_resolution(c) == 9


def test_gistar_marks_hot_center_and_cold_periphery():
    center = cell_of(*PLAZA, 9)
    cells = h3.grid_disk(center, 3)
    hot = set(h3.grid_disk(center, 1))
    values = {c: (1.0 if c in hot else 0.1) for c in cells}
    z = getis_ord_gi_star(values)
    assert z[center] > 2.576
    assert classify_z(z[center]) == "caliente_99"
    assert max(z, key=z.get) in hot


def test_gistar_constant_values_are_neutral():
    cells = h3.grid_disk(cell_of(*PLAZA, 9), 2)
    assert set(getis_ord_gi_star({c: 0.5 for c in cells}).values()) == {0.0}


def test_gistar_too_few_cells():
    assert getis_ord_gi_star({"a": 1, "b": 2}) == {"a": 0.0, "b": 0.0}


@pytest.mark.parametrize("z,label", [(3, "caliente_99"), (2, "caliente_95"), (1.7, "caliente_90"),
                                     (0.5, "neutral"), (-2.0, "frio_95")])
def test_classify_z(z, label):
    assert classify_z(z) == label


def test_dbscan_two_clusters_and_noise():
    a = [(-13.1630, -74.2240), (-13.1631, -74.2241), (-13.1632, -74.2240)]
    b = [(-13.1700, -74.2300), (-13.1701, -74.2301)]
    noise = [(-13.1500, -74.2100)]
    pts = a + b + noise
    labels = dbscan(pts, eps_m=50, min_samples=2)
    assert len(set(labels[:3])) == 1 and len(set(labels[3:5])) == 1
    assert labels[0] != labels[3] and labels[5] == -1
    cl = clusters_from_labels(pts, labels)
    assert len(cl) == 2 and len(cl[0].members) == 3
