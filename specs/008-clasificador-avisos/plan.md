# 008 · Plan técnico

- **Datos:** `datos/limpios/avisos_texto/avisos_panama_entrenamiento.csv` (Mendeley Data tmwrd45m7x v2,
  CC BY 4.0): 165 334 publicaciones etiquetadas, con particiones de entrenamiento (132 268), validación
  (16 534) y prueba (16 532).
- **Modelo:** Naive Bayes multinomial con unigramas y bigramas (12 000 términos con frecuencia ≥ 5),
  palabras vacías en español retiradas. Dos tareas: `incidente` (sí/no) y `tipo`
  (accidente / obstáculo / peligro, en textos con una sola etiqueta).
- **Entrenamiento:** `backend/scripts/entrenar_clasificador_avisos.py` (NumPy) →
  `app/infrastructure/models/clasificador_avisos.json`; métricas en `docs/resultados/clasificador_avisos.json`.
- **Inferencia:** Python puro en el dominio (`domain/semantic/classifier.py`), sin dependencias pesadas.
- **Integración:** `HybridExtractor` decora el extractor por reglas (patrón Decorator + Strategy).
  Cadena configurada por `build_extractor`: reglas → reglas + NB → LLM local con respaldo.
  `AYARUTA_SEMANTIC_CLASSIFIER=true|false`.

## Resultados en el conjunto de prueba
| Tarea | Exactitud | F1 macro | F1 macro línea base | F1 por clase |
|---|---|---|---|---|
| incidente | 0,831 | 0,812 | 0,395 | no 0,753 · sí 0,871 |
| tipo | 0,951 | 0,880 | 0,226 | accidente 0,972 · obstáculo 0,960 · peligro 0,707 |

## Limitación declarada
El léxico de Panamá difiere del de Ayacucho («tranque» frente a «congestión», «choque» frecuente en
noticias no viales). Por eso el modelo solo refuerza la confianza de las reglas cuando estas reconocen el
aviso, y decide la categoría únicamente cuando las reglas no la reconocen. Los avisos validados por los
operadores del AMA permitirán reentrenar el modelo con vocabulario local.
