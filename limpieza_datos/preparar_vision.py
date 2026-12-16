"""Unifica las anotaciones de VisDrone, BMD-45 y tuk-tuk en las clases de vehículos de Ayacucho.

Criterio: estos conjuntos no son de Ayacucho; se usan solo para entrenar el detector (M1). Sus clases se
llevan a 8 clases que existen en el tránsito del AMA (la mototaxi equivale al tuk-tuk / auto-rickshaw).

Modo 1 (por defecto): escribe en ``datos/limpios/vision`` solo las anotaciones limpias (``anotaciones.csv.gz``,
``imagenes.csv`` y ``clases.yaml``), sin duplicar los ~2,5 GB de imágenes.
Modo 2 (``--extraer DESTINO``): en el equipo de entrenamiento, arma un conjunto YOLO listo
(``DESTINO/images/{train,val,test}`` y ``DESTINO/labels/...``) leyendo las imágenes desde ``datos/crudos``.

Uso (desde AyaRuta/codigo):
    python limpieza_datos/preparar_vision.py --datos ../datos
    python limpieza_datos/preparar_vision.py --datos ../datos --extraer /ruta/yolo_ayacucho
"""
from __future__ import annotations

import argparse
import json
import shutil
import tarfile
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

import pandas as pd
from PIL import Image

CLASES = ["auto", "combi_minibus", "bus", "camion", "mototaxi", "moto", "bicicleta", "peaton"]
LADO_MINIMO = 4  # px; cajas más pequeñas se descartan

# VisDrone: 0 regiones ignoradas y 11 "others" se descartan.
VISDRONE = {1: "peaton", 2: "peaton", 3: "bicicleta", 4: "auto", 5: "combi_minibus", 6: "camion",
            7: "mototaxi", 8: "mototaxi", 9: "bus", 10: "moto"}
BMD45 = {"Hatchback": "auto", "Sedan": "auto", "SUV": "auto", "MUV": "auto", "Van": "combi_minibus",
         "Mini-bus": "combi_minibus", "Tempo-traveller": "combi_minibus", "Bus": "bus", "Truck": "camion",
         "LCV": "camion", "Three-wheeler": "mototaxi", "Two-wheeler": "moto", "Bicycle": "bicicleta"}
TUKTUK = {"tuktuk": "mototaxi", "rickshaw": "mototaxi", "Rickshaw": "mototaxi", "auto": "mototaxi",
          "auto-rickshaw": "mototaxi", "autorickshaw": "mototaxi", "car": "auto", "Car": "auto", "bus": "bus",
          "truck": "camion", "lorry": "camion", "motorcycle": "moto", "bike": "moto", "Bike": "moto",
          "bicycle": "bicicleta"}
# En "rickshaw" hay clases sin significado documentado ('0'…'6'): se descartan las imágenes que las tengan,
# porque quitar solo esas cajas dejaría vehículos sin etiquetar.
SPLITS = {"train": "train", "valid": "val", "val": "val", "test": "test", "test-dev": "test"}


def caja(fuente, split, contenedor, ruta, ancho, alto, clase, x, y, w, h):
    x0, y0 = max(0.0, x), max(0.0, y)
    x1, y1 = min(float(ancho), x + w), min(float(alto), y + h)
    if x1 - x0 < LADO_MINIMO or y1 - y0 < LADO_MINIMO:
        return None
    return {"fuente": fuente, "split": split, "contenedor": contenedor, "ruta": ruta, "clase": clase,
            "x_min": round(x0, 1), "y_min": round(y0, 1), "x_max": round(x1, 1), "y_max": round(y1, 1)}


def unir_partes(partes: list[Path], tmp: Path) -> Path:
    destino = tmp / partes[0].name.split(".part-")[0]
    if not destino.exists():
        with open(destino, "wb") as out:
            for p in partes:
                with open(p, "rb") as f:
                    shutil.copyfileobj(f, out, 16 << 20)
    return destino


def visdrone(crudos: Path, tmp: Path, imgs: list, cajas: list) -> None:
    base = crudos / "visdrone"
    zips = {"val": base / "VisDrone2019-DET-val.zip", "test": base / "VisDrone2019-DET-test-dev.zip",
            "train": unir_partes(sorted(base.glob("VisDrone2019-DET-train.zip.part-*")), tmp)}
    for split, zp in zips.items():
        contenedor = str(zp.relative_to(crudos)) if zp.is_relative_to(crudos) else \
            "visdrone/VisDrone2019-DET-train.zip.part-*"
        with zipfile.ZipFile(zp) as z:
            nombres = set(z.namelist())
            for n in sorted(nombres):
                if "/annotations/" not in n or not n.endswith(".txt"):
                    continue
                ruta_img = n.replace("/annotations/", "/images/")[:-4] + ".jpg"
                if ruta_img not in nombres:
                    continue
                with z.open(ruta_img) as f:
                    ancho, alto = Image.open(f).size
                imgs.append({"fuente": "visdrone", "split": split, "contenedor": contenedor, "ruta": ruta_img,
                             "ancho": ancho, "alto": alto})
                for linea in z.read(n).decode().splitlines():
                    v = [int(float(t)) for t in linea.strip().rstrip(",").split(",")[:6]]
                    if len(v) < 6 or v[4] == 0 or v[5] not in VISDRONE:
                        continue
                    c = caja("visdrone", split, contenedor, ruta_img, ancho, alto, VISDRONE[v[5]], *v[:4])
                    if c:
                        cajas.append(c)


def coco(datos: dict, fuente, split, contenedor, prefijo, mapa, imgs, cajas, descartar_desconocidas=False):
    cats = {c["id"]: c["name"] for c in datos["categories"]}
    por_img: dict[int, list] = {}
    for a in datos["annotations"]:
        por_img.setdefault(a["image_id"], []).append(a)
    descartadas = 0
    for im in datos["images"]:
        anns = por_img.get(im["id"], [])
        nombres = [cats[a["category_id"]] for a in anns]
        if descartar_desconocidas and any(n not in mapa for n in nombres):
            descartadas += 1
            continue
        ruta = prefijo + im["file_name"]
        imgs.append({"fuente": fuente, "split": split, "contenedor": contenedor, "ruta": ruta,
                     "ancho": im["width"], "alto": im["height"]})
        for a, n in zip(anns, nombres):
            if n in mapa:
                c = caja(fuente, split, contenedor, ruta, im["width"], im["height"], mapa[n], *a["bbox"])
                if c:
                    cajas.append(c)
    return descartadas


def bmd45(crudos: Path, imgs, cajas) -> None:
    carpeta = "bmd45/BMD-45-Val-muestra"
    datos = json.load(open(crudos / carpeta / "_annotations.coco.json", encoding="utf-8"))
    # Muestra de validación de BMD-45: se reserva como prueba de tránsito urbano denso con mototaxis.
    coco(datos, "bmd45", "test", carpeta, "", BMD45, imgs, cajas)


def tuktuk(crudos: Path, tmp: Path, imgs, cajas) -> int:
    tar = unir_partes(sorted((crudos / "tuktuk").glob("tuk-tuk-detection.tar.part-*")), tmp)
    contenedor = "tuktuk/tuk-tuk-detection.tar.part-*"
    descartadas = 0
    with tarfile.open(tar) as t:
        for m in t.getmembers():
            n = m.name
            if n.endswith("_annotations.coco.json"):
                partes = n.split("/")
                split = SPLITS[partes[-2]]
                fuente = "rickshaw" if "rickshaw" in partes else "tuktuk"
                datos = json.load(t.extractfile(m))
                descartadas += coco(datos, fuente, split, contenedor, "/".join(partes[:-1]) + "/", TUKTUK,
                                    imgs, cajas, descartar_desconocidas=(fuente == "rickshaw"))
            elif n.endswith(".xml") and "datacluster_auto" in n:
                r = ET.parse(t.extractfile(m)).getroot()
                ancho, alto = int(r.find("size/width").text), int(r.find("size/height").text)
                ruta = "tuktuk/datacluster_auto/auto/auto/" + r.find("filename").text
                objs = [(o.find("name").text, o.find("bndbox")) for o in r.findall("object")]
                if any(nm not in TUKTUK for nm, _ in objs):
                    descartadas += 1
                    continue
                imgs.append({"fuente": "datacluster", "split": "train", "contenedor": contenedor, "ruta": ruta,
                             "ancho": ancho, "alto": alto})
                for nm, b in objs:
                    x0, y0, x1, y1 = (float(b.find(k).text) for k in ("xmin", "ymin", "xmax", "ymax"))
                    c = caja("datacluster", "train", contenedor, ruta, ancho, alto, TUKTUK[nm], x0, y0,
                             x1 - x0, y1 - y0)
                    if c:
                        cajas.append(c)
    return descartadas


def extraer(crudos: Path, salida_vision: Path, destino: Path, tmp: Path) -> None:
    imgs = pd.read_csv(salida_vision / "imagenes.csv")
    cajas = pd.read_csv(salida_vision / "anotaciones.csv.gz")
    idx = {c: i for i, c in enumerate(CLASES)}
    contenedores = {
        "visdrone/VisDrone2019-DET-train.zip.part-*":
            unir_partes(sorted((crudos / "visdrone").glob("VisDrone2019-DET-train.zip.part-*")), tmp),
        "tuktuk/tuk-tuk-detection.tar.part-*":
            unir_partes(sorted((crudos / "tuktuk").glob("tuk-tuk-detection.tar.part-*")), tmp),
    }
    abiertos: dict = {}

    def leer(contenedor, ruta) -> bytes:
        p = contenedores.get(contenedor, crudos / contenedor)
        if p.is_dir():
            return (p / ruta).read_bytes()
        if p not in abiertos:
            abiertos[p] = zipfile.ZipFile(p) if p.suffix == ".zip" else tarfile.open(p)
        a = abiertos[p]
        return a.read(ruta) if isinstance(a, zipfile.ZipFile) else a.extractfile(ruta).read()

    grupos = cajas.groupby("ruta")
    for i, im in enumerate(imgs.itertuples()):
        nombre = f"{im.fuente}_{i:06d}{Path(im.ruta).suffix.lower()}"
        (destino / "images" / im.split).mkdir(parents=True, exist_ok=True)
        (destino / "labels" / im.split).mkdir(parents=True, exist_ok=True)
        (destino / "images" / im.split / nombre).write_bytes(leer(im.contenedor, im.ruta))
        lineas = []
        if im.ruta in grupos.groups:
            for c in grupos.get_group(im.ruta).itertuples():
                cx, cy = (c.x_min + c.x_max) / 2 / im.ancho, (c.y_min + c.y_max) / 2 / im.alto
                w, h = (c.x_max - c.x_min) / im.ancho, (c.y_max - c.y_min) / im.alto
                lineas.append(f"{idx[c.clase]} {cx:.6f} {cy:.6f} {w:.6f} {h:.6f}")
        (destino / "labels" / im.split / (Path(nombre).stem + ".txt")).write_text("\n".join(lineas))
    (destino / "data.yaml").write_text(
        f"path: {destino}\ntrain: images/train\nval: images/val\ntest: images/test\n"
        "names:\n" + "".join(f"  {i}: {c}\n" for i, c in enumerate(CLASES)), encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--datos", type=Path, default=Path(__file__).resolve().parents[2] / "datos")
    ap.add_argument("--extraer", type=Path, help="carpeta donde armar el conjunto YOLO con imágenes")
    args = ap.parse_args()
    crudos, salida = args.datos / "crudos", args.datos / "limpios" / "vision"
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        if args.extraer:
            extraer(crudos, salida, args.extraer, tmp)
            return
        imgs, cajas = [], []
        visdrone(crudos, tmp, imgs, cajas)
        bmd45(crudos, imgs, cajas)
        descartadas = tuktuk(crudos, tmp, imgs, cajas)
    salida.mkdir(parents=True, exist_ok=True)
    di, dc = pd.DataFrame(imgs).drop_duplicates("ruta"), pd.DataFrame(cajas)
    dc = dc[dc.ruta.isin(di.ruta)]
    di["cajas"] = di.ruta.map(dc.ruta.value_counts()).fillna(0).astype(int)
    di.to_csv(salida / "imagenes.csv", index=False)
    dc.to_csv(salida / "anotaciones.csv.gz", index=False)
    (salida / "clases.yaml").write_text("names:\n" + "".join(f"  {i}: {c}\n" for i, c in enumerate(CLASES)),
                                        encoding="utf-8")
    print("imágenes:", di.groupby(["fuente", "split"]).size().to_dict())
    print("cajas por clase:", dc.clase.value_counts().to_dict())
    print("imágenes descartadas por clases desconocidas:", descartadas)


if __name__ == "__main__":
    main()
