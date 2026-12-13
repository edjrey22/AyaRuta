# 003 · Plan técnico
- Patrón Strategy: `RuleBasedExtractor` (reglas + gazetteer) y `OllamaExtractor` (LLM local con salida JSON y *fallback*).
- Horas interpretadas en `America/Lima` y persistidas en UTC.
- Georreferenciación: arista por nombre de vía; si hay coordenadas, la más cercana de esa vía.
- Al crear o cambiar un aviso se invalidan `edgestate` y `heatmap` (INCR de versión).
