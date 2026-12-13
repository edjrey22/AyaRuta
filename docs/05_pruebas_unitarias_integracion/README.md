# Criterio 5 · Pruebas unitarias e integración

## Resultados (ejecutados el 13/12/2026)
| Suite | Herramienta | Pruebas | Resultado | Cobertura |
|---|---|---|---|---|
| Backend unitarias | pytest | 59 | 59 pasan | — |
| Backend integración (API + BD + caché + contrato) | pytest + TestClient | 20 | 20 pasan | — |
| **Backend total** | pytest-cov | **79** | **79 pasan** | **97 % de líneas** |
| App móvil (unidad + componentes + pantallas) | Jest + Testing Library | **39** | **39 pasan** | **95 % de líneas** |

Evidencias completas: `evidencias/backend_pytest.txt` y `evidencias/mobile_jest.txt`.

## Qué cubren
**Unitarias (funciones puras, valores calculados a mano):**
- BPR: `t(100 m, 36 km/h) = 10 s`; en capacidad añade 15 %; monotonía; capacidad 0 ⇒ ∞.
- HCM: `d₁(C=90, g=40, X=0,5) = 17,86 s`; saturación acotada a 1.
- A*: mismo costo que Dijkstra expandiendo menos nodos; heurística admisible; aristas ∞ intransitables.
- Gi*: centro caliente con z > 2,576; valores constantes ⇒ z = 0; clasificación 90/95/99 %.
- DBSCAN: dos conglomerados y un punto de ruido.
- IA semántica: 6 categorías, gazetteer, severidad parcial/total, horario con cruce de medianoche, *fallback* del LLM.
- Pronóstico: tres horizontes, cierre ⇒ ∞, MAE/RMSE/MAPE.
- Caché: hit tras miss, invalidación por versión, TTL, **degradación ante Redis caído** (Redis simulado con fakeredis).
- Seguridad: bcrypt, JWT manipulado o expirado.

**Integración (API real + SQLite en memoria + caché):** registro/login/me, validaciones 422, roles
403, ruta dinámica ≤ estática, cierre que cambia la ruta e invalida la caché, ETag/304, puntos
críticos, pronóstico, favoritos, ingesta, límite de tasa 429, métricas y **prueba de contrato contra `openapi.yaml`**.

**Móvil:** formato (duraciones, km con coma), colores Gi*, cliente HTTP (Bearer, reintento en 503,
no reintenta POST/4xx, red caída), `RouteSummary`, `LoginScreen`, `RegisterScreen`, `AlertsScreen`,
`MapScreen` (origen, destino, comparación, GPS) y `ProfileScreen`.

## Cómo ejecutar
```bash
cd backend && pip install -r requirements-dev.txt && pytest -m "unit or integration" --cov=app
cd mobile && npm ci && npm run test:ci
```
