"""Importa la red vial real del Área Metropolitana de Ayacucho desde OpenStreetMap (OSMnx).

Uso:  pip install osmnx && python scripts/importar_osm.py --db postgresql+psycopg://...
Genera road_nodes y road_edges con capacidad y velocidad según el tipo de vía (highway).
"""
import argparse

CAPACITY = {"primary": 1800, "secondary": 1400, "tertiary": 1000, "residential": 700}
SPEED = {"primary": 45, "secondary": 40, "tertiary": 30, "residential": 25}
DISTRICTS = ["Ayacucho", "San Juan Bautista", "Carmen Alto",
             "Andrés Avelino Cáceres Dorregaray", "Jesús Nazareno"]


def main() -> None:
    import osmnx as ox
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session

    from app.domain.traffic.spatial import cell_of
    from app.infrastructure.persistence.base import Base
    from app.infrastructure.persistence.models import Edge, Node

    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    args = ap.parse_args()
    places = [f"{d}, Huamanga, Ayacucho, Peru" for d in DISTRICTS]
    g = ox.graph_from_place(places, network_type="drive", simplify=True)
    eng = create_engine(args.db)
    Base.metadata.create_all(eng)
    with Session(eng) as db:
        idmap = {}
        for i, (osm, d) in enumerate(g.nodes(data=True), start=1):
            idmap[osm] = i
            db.add(Node(id=i, osm_id=osm, lat=d["y"], lon=d["x"],
                        has_signal=d.get("highway") == "traffic_signals"))
        for k, (u, v, d) in enumerate(g.edges(data=True), start=1):
            hw = d.get("highway", "residential")
            hw = hw[0] if isinstance(hw, list) else hw
            name = d.get("name", "")
            name = name[0] if isinstance(name, list) else name
            lat = (g.nodes[u]["y"] + g.nodes[v]["y"]) / 2
            lon = (g.nodes[u]["x"] + g.nodes[v]["x"]) / 2
            db.add(Edge(id=k, source_id=idmap[u], target_id=idmap[v], name=name or "",
                        length_m=d["length"], free_speed_kmh=SPEED.get(hw, 25),
                        capacity_vph=CAPACITY.get(hw, 700), h3_cell=cell_of(lat, lon, 9)))
        db.commit()
    print(f"Importados {g.number_of_nodes()} nodos y {g.number_of_edges()} aristas")


if __name__ == "__main__":
    main()
