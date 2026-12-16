# Guion de sustentación (≈ 15 minutos)

| Diapositiva | Tiempo | Mensaje clave |
|---|---|---|
| 1 Portada | 0:30 | Qué es AyaRuta y de qué tesis nace |
| 2 Problema | 1:15 | Ayacucho se congestiona y no hay datos; las apps comerciales no ven la ciudad |
| 3 Módulos | 0:45 | M1–M5; el software implementa M2–M5 sobre la red real y recibe M1 |
| 4 Requerimientos | 0:45 | 19 RF y 10 RNF, cada RNF con meta medible y evidencia |
| 5 Casos de uso | 0:45 | Conductor y operador; include/extend |
| 6 C4 | 1:00 | App, Worker CDN, API sin estado en Render, Upstash y Supabase |
| 7 Arquitectura limpia | 1:15 | Capas, regla de dependencia y SOLID; prueba de arquitectura |
| 8 Algoritmos | 1:00 | Peso dinámico, BPR, Gi*; probados con valores a mano |
| 9 Datos reales | 1:15 | OSM, LargeST, Open-Meteo, Mendeley, ONSV; modelos que superan su línea base |
| 10 SDD | 0:45 | Spec → contrato → tareas → pruebas → código; trazabilidad en CI |
| 11 Interfaz | 0:45 | Cochinilla, azul retablo, ETA de un vistazo |
| 12 Pruebas | 0:45 | 118 + 39 pruebas; la E2E encontró defectos reales |
| 13 k6 | 1:00 | 100 usuarios OK en la red real; optimización del mapa de calor; 500 muestra el límite |
| 14 Escalabilidad y caché | 0:45 | Cuatro niveles; sin estado; particiones y pooler |
| 15 Subdominios, CDN y CI/CD | 0:45 | Servicios gratuitos, Worker CDN y CD tras CI en verde |
| 16 Resultados | 1:00 | −9.2 % de tiempo en 36 pares reales, p < .001 |
| 17 Conclusiones | 0:30 | Siguiente paso: despliegue + visión + SUMO |

# Preguntas probables del jurado

**¿Por qué A* y no solo Dijkstra?** A* encuentra el mismo camino óptimo (la heurística distancia/velocidad
máxima nunca sobreestima) pero expande menos nodos; la prueba `test_astar_matches_dijkstra_cost_and_expands_fewer_nodes` lo verifica.

**¿Qué pasa si la IA semántica se equivoca?** Los avisos con confianza < 0.5 o sin vía reconocida quedan
"pendientes" y no afectan el ruteo hasta que un operador los valida. Si el LLM no responde, se usan reglas.

**¿Por qué Getis-Ord Gi* y no solo colorear por congestión?** Gi* indica si una concentración es
estadísticamente significativa (z ≥ 1.96 al 95 %) o se debe al azar; evita marcar como críticas zonas con un pico aislado.

**¿Cómo escala si toda la ciudad la usa?** API sin estado con HPA (1 instancia en Render; 3–20 réplicas en Kubernetes si crece), caché en cuatro niveles
(el Worker de Cloudflare absorbe el mapa de calor y el riesgo) y el pooler de Supabase. En la red real, un solo equipo sostuvo 100 usuarios con p95 de 451 ms en la ruta y sin errores.

**¿El 9.2 % es el resultado de la tesis?** No. Es una verificación del software sobre la red vial real del
AMA con observaciones sintéticas (en la malla de demostración fue 29.7 %). El resultado de la tesis se obtendrá
con SUMO y los conteos del módulo de visión.

**¿Por qué un clasificador entrenado con mensajes de Panamá?** Es el único conjunto abierto grande de avisos
viales en español (165,334 mensajes). Como el vocabulario no se transfiere del todo, el clasificador solo eleva la
confianza cuando las reglas reconocen la categoría; se recomienda reentrenarlo con avisos de Ayacucho.

**¿Por qué ridge y no XGBoost?** Ridge es ligero, se sirve sin dependencias de aprendizaje automático y ya reduce
el MAE a 60 min en 34.4 % frente a la persistencia; el puerto `VolumeModel` permite cambiarlo por XGBoost sin tocar
los casos de uso.

**¿Qué es la arquitectura limpia?** Separar dominio, casos de uso, infraestructura y presentación, con
dependencias que solo apuntan hacia el dominio (Martin, 2017); `test_arquitectura.py` lo verifica en CI.

**¿Por qué React Native y no Flutter o nativo?** Una base TypeScript para Android e iOS, actualizaciones OTA
con EAS sin pasar por la tienda y el mismo lenguaje de tipos que el contrato OpenAPI.

**¿Cómo se protegen los datos personales?** Contraseñas con bcrypt, JWT con expiración, token cifrado en el
teléfono (Keychain/Keystore), TLS 1.2+, rol analítico sin acceso a correos, rutas nunca cacheadas en el CDN.

**¿Qué es SDD y en qué se diferencia de TDD?** En SDD la especificación (historias, criterios y contrato
OpenAPI) es el artefacto principal y gobierna el código; las pruebas (TDD) son la forma de verificar que el código cumple la especificación.
