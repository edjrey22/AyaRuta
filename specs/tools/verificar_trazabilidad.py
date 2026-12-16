"""Verifica la trazabilidad SDD: requisito → spec → contrato → prueba.

Falla (código 1) si:
  * una spec o tarea nombra una prueba que no existe en el código;
  * un requisito RF-xx del contrato OpenAPI no está cubierto por ninguna spec;
  * una tarea de tasks.md sigue sin marcar ([ ]) en la rama principal.
Además genera specs/TRAZABILIDAD.md con la matriz completa.
Uso: python specs/tools/verificar_trazabilidad.py [--escribir]
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SPECS = RAIZ / "specs"
CARPETAS_PRUEBAS = [RAIZ / "backend" / "tests", RAIZ / "mobile" / "__tests__", RAIZ / "mobile" / "e2e",
                    RAIZ / "tests" / "load"]


def pruebas_existentes() -> tuple[set[str], set[str]]:
    """Devuelve (nombres de funciones test_*, nombres de archivos de prueba)."""
    funciones, archivos = set(), set()
    for carpeta in CARPETAS_PRUEBAS:
        for f in carpeta.rglob("*"):
            if not f.is_file() or "node_modules" in f.parts:
                continue
            archivos.add(f.name)
            if f.suffix == ".py":
                funciones.update(re.findall(r"def (test_\w+)", f.read_text(encoding="utf-8")))
    return funciones, archivos


def referencias(texto: str) -> set[str]:
    refs = set()
    texto = re.sub(r"```.*?```", "", texto, flags=re.S)  # descarta bloques Gherkin
    for r in re.findall(r"`([^`\n]+)`", texto):
        r = r.split("::")[-1]
        nombre = r.split("/")[-1]
        if nombre.startswith("test_") or re.search(r"\.(test\.tsx?|ya?ml|js)$", nombre) and (
                "test" in r or "e2e" in r or "k6" in r):
            refs.add(nombre.removesuffix("…"))
    return refs


def main() -> int:
    funciones, archivos = pruebas_existentes()
    errores: list[str] = []
    filas: list[str] = []
    rf_cubiertos: set[str] = set()
    for carpeta in sorted(p for p in SPECS.iterdir() if p.is_dir() and re.match(r"\d{3}-", p.name)):
        textos = {n: (carpeta / n).read_text(encoding="utf-8") for n in ("spec.md", "plan.md", "tasks.md")
                  if (carpeta / n).exists()}
        for faltante in {"spec.md", "plan.md", "tasks.md"} - textos.keys():
            errores.append(f"{carpeta.name}: falta {faltante}")
        todo = "\n".join(textos.values())
        hus = sorted(set(re.findall(r"HU-\d+(?:/\d+)?", textos.get("spec.md", ""))))
        rfs = set(re.findall(r"RF-\d+", todo))
        for hu in hus:  # HU-07 ⇔ RF-07 por convención del documento de requerimientos
            for n in hu[3:].split("/"):
                rfs.add(f"RF-{int(n):02d}")
        rf_cubiertos |= rfs
        refs = referencias(todo)
        for r in sorted(refs):
            if not (r in funciones or r in archivos or r.endswith(".py") and r in archivos):
                errores.append(f"{carpeta.name}: la prueba `{r}` no existe")
        pendientes = re.findall(r"- \[ \] (.+)", textos.get("tasks.md", ""))
        errores += [f"{carpeta.name}: tarea pendiente «{t}»" for t in pendientes]
        tareas = len(re.findall(r"- \[[x ]\]", textos.get("tasks.md", "")))
        filas.append(f"| {carpeta.name} | {', '.join(sorted(rfs))} | {', '.join(hus)} | {tareas} | "
                     f"{'<br>'.join(f'`{r}`' for r in sorted(refs))} |")

    contrato = (SPECS / "openapi.yaml").read_text(encoding="utf-8")
    rf_contrato = set(re.findall(r"RF-(\d+)", contrato))
    rf_contrato |= {m for a, b in re.findall(r"RF-(\d+)/RF-(\d+)", contrato) for m in (a, b)}
    for n in sorted(rf_contrato):
        if f"RF-{int(n):02d}" not in rf_cubiertos:
            errores.append(f"RF-{int(n):02d} está en openapi.yaml pero ninguna spec lo cubre")

    matriz = "\n".join([
        "# Matriz de trazabilidad SDD",
        "",
        "Generada por `specs/tools/verificar_trazabilidad.py`; CI falla si alguna referencia se rompe.",
        "",
        "| Spec | Requisitos | Historias | Tareas | Pruebas que la verifican |",
        "|---|---|---|---|---|",
        *filas,
        "",
    ])
    if "--escribir" in sys.argv:
        (SPECS / "TRAZABILIDAD.md").write_text(matriz, encoding="utf-8")
    elif (SPECS / "TRAZABILIDAD.md").read_text(encoding="utf-8") != matriz:
        errores.append("specs/TRAZABILIDAD.md está desactualizada: ejecute el script con --escribir")

    for e in errores:
        print(f"ERROR  {e}")
    print(f"{len(filas)} specs, {len(rf_cubiertos)} requisitos cubiertos, {len(errores)} errores")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
