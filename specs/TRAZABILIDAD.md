# Matriz de trazabilidad SDD

Generada por `specs/tools/verificar_trazabilidad.py`; CI falla si alguna referencia se rompe.

| Spec | Requisitos | Historias | Tareas | Pruebas que la verifican |
|---|---|---|---|---|
| 001-ruteo-dinamico | RF-03, RF-04, RF-08 | HU-03, HU-04, HU-08 | 8 | `load.js`<br>`test_alert_closure_changes_route_and_invalidates_cache`<br>`test_bpr.py`<br>`test_contract.py`<br>`test_dynamic_route_is_not_slower_than_static`<br>`test_forecast.py`<br>`test_forecast_endpoint`<br>`test_forecast_returns_three_horizons_and_closure_is_impassable`<br>`test_route_param_validation`<br>`test_routing.py` |
| 002-mapa-de-calor | RF-05, RF-06 | HU-05, HU-06 | 6 | `test_dbscan_two_clusters_and_noise`<br>`test_gistar_marks_hot_center_and_cold_periphery`<br>`test_heatmap_cache_and_etag`<br>`test_hotspots` |
| 003-avisos-ia-semantica | RF-07, RF-09 | HU-07, HU-09 | 5 | `test_low_confidence_alert_is_pending_and_operator_validates`<br>`test_semantic.py` |
| 004-cuentas-y-favoritos | RF-01, RF-02, RF-12 | HU-01/02, HU-12 | 8 | `01_registro_login.yaml`<br>`LoginScreen.test.tsx`<br>`ProfileRegister.test.tsx`<br>`client.test.ts`<br>`test_favorites_are_private_to_their_owner`<br>`test_favorites_crud`<br>`test_jwt_roundtrip_and_tampering`<br>`test_login_wrong_password`<br>`test_me_requires_token`<br>`test_password_hashing`<br>`test_register_login_me_flow`<br>`test_register_validation` |
| 005-ingesta-e-indicadores | RF-10, RF-11 | HU-10, HU-11 | 6 | `ProfileRegister.test.tsx`<br>`alerts_write.js`<br>`test_observation_ingest_requires_operator`<br>`test_route_logs_trip_and_stats` |
| 006-red-vial-real | RF-13, RF-14 | HU-13, HU-14 | 6 | `test_ama_network_routes_plaza_to_unsch`<br>`test_build_network_marks_signals`<br>`test_build_network_oneway_and_speed`<br>`test_build_network_splits_at_intersections` |
| 007-pronostico-y-clima | RF-15, RF-16 | HU-15, HU-16 | 6 | `test_climatology_uses_local_month_and_hour`<br>`test_open_meteo_live_and_fallback`<br>`test_rain_increases_travel_time`<br>`test_ridge_follows_recent_rise`<br>`test_ridge_stable_series_predicts_close_to_level`<br>`test_trained_model_has_three_horizons_and_beats_persistence`<br>`test_weather_capacity_factor` |
| 008-clasificador-avisos | RF-17, RF-18 | HU-17, HU-18 | 5 | `test_hybrid_assigns_category_when_rules_do_not`<br>`test_hybrid_lowers_confidence_of_non_incident_text`<br>`test_hybrid_only_boosts_when_rules_recognize_category`<br>`test_real_classifier_separates_incident_from_chatter`<br>`test_tokenize_normalizes_and_builds_bigrams`<br>`test_trained_classifier_beats_majority_baseline` |
| 009-riesgo-vial | RF-19 | HU-19 | 5 | `test_crashes_near_path_radius`<br>`test_risk_cells_aggregate_by_h3`<br>`test_risk_endpoint_real_onsv_data`<br>`test_route_reports_fatal_crashes_nearby` |
| 010-navegacion-3d | RF-03, RF-04, RF-20, RF-21, RF-22 | HU-20, HU-21, HU-22 | 12 | `MapScreen.test.tsx`<br>`NavigationScreen.test.tsx`<br>`maneuvers.test.ts`<br>`mapStyle.test.ts`<br>`navGeometry.test.ts`<br>`navState.test.ts`<br>`navTheme.test.ts` |
| 011-tipo-de-vehiculo | RF-23, RF-24 | HU-23, HU-24 | 7 | `MapScreen.test.tsx`<br>`NavigationScreen.test.tsx`<br>`VehicleSelector.test.tsx`<br>`vehicles.test.ts` |
