# 009 · Plan técnico

- **Datos:** `datos/limpios/onsv/siniestros_fatales_ama_2021-2025.csv` (Observatorio Nacional de Seguridad
  Vial, MTC; datos abiertos). 43 siniestros fatales en los cinco distritos, 42 con coordenadas válidas.
- **Extracción:** `backend/scripts/construir_riesgo_onsv.py` → `app/infrastructure/models/siniestros_onsv.json`.
- **Dominio:** `domain/traffic/risk.py` (`Crash`, `risk_cells`, `crashes_near_path` con prefiltro por caja).
- **Puerto:** `CrashRepository`; adaptador `JsonCrashRepository` (datos históricos, en memoria).
- **Casos de uso:** `GetRoadRisk` y `PlanRoute` (campo `fatal_crashes_nearby`).
- **HTTP:** `GET /api/v1/risk?res=8`, `Cache-Control: max-age=3600, s-maxage=86400` porque los datos son
  históricos y cambian una vez al año.
