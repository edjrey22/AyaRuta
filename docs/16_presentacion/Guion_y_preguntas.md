# Guion de sustentación (≈ 15 minutos)

| Diapositiva | Tiempo | Mensaje clave |
|---|---|---|
| 1 Portada | 0:30 | Qué es AyaRuta y de qué tesis nace |
| 2 Problema | 1:30 | Ayacucho se congestiona y no hay datos; las apps comerciales no ven la ciudad |
| 3 Módulos | 1:00 | M1–M5; el software implementa M2–M5 y recibe M1 |
| 4 Requerimientos | 1:00 | Cada RNF tiene meta medible y evidencia |
| 5 Casos de uso | 1:00 | Conductor y operador; include/extend |
| 6 C4 | 1:30 | App, CDN, API sin estado, Redis, PostgreSQL |
| 7 Algoritmos | 1:30 | Peso dinámico, BPR, Gi*; probados con valores a mano |
| 8 SDD | 1:00 | Spec → contrato → tareas → pruebas → código |
| 9 Interfaz | 1:00 | Cochinilla, azul retablo, ETA de un vistazo |
| 10 Pruebas | 1:00 | 118 pruebas; E2E encontró defectos reales |
| 11 k6 | 1:00 | 100 usuarios OK; 500 muestra el límite de un nodo |
| 12 Escalabilidad y caché | 1:00 | Cuatro niveles; HPA; particiones |
| 13 DNS/CDN y CI/CD | 0:45 | IaC con Terraform, pipeline con aprobación |
| 14 Resultados | 1:00 | −29,7 % de tiempo, p < 0,001 (red de demostración) |
| 15 Conclusiones | 0:45 | Siguiente paso: red real + visión + SUMO |

# Preguntas probables del jurado

**¿Por qué A* y no solo Dijkstra?** A* encuentra el mismo camino óptimo (la heurística distancia/velocidad
máxima nunca sobreestima) pero expande menos nodos; la prueba `test_astar_matches_dijkstra_cost_and_expands_fewer_nodes` lo verifica.

**¿Qué pasa si la IA semántica se equivoca?** Los avisos con confianza < 0,5 o sin vía reconocida quedan
"pendientes" y no afectan el ruteo hasta que un operador los valida. Si el LLM no responde, se usan reglas.

**¿Por qué Getis-Ord Gi* y no solo colorear por congestión?** Gi* indica si una concentración es
estadísticamente significativa (z ≥ 1,96 al 95 %) o se debe al azar; evita marcar como críticas zonas con un pico aislado.

**¿Cómo escala si toda la ciudad la usa?** API sin estado con HPA (3–20 réplicas), caché en cuatro niveles
(el CDN absorbe casi todo el mapa de calor), réplicas de lectura y PgBouncer. Un nodo sostuvo 100 usuarios con p95 de 14 ms.

**¿Los resultados de 29,7 % son los de la tesis?** No. Son una verificación del software sobre una red de
demostración con datos sintéticos. El resultado de la tesis se obtendrá con SUMO sobre la red real de OpenStreetMap y la población censal.

**¿Por qué React Native y no Flutter o nativo?** Una base TypeScript para Android e iOS, actualizaciones OTA
con EAS sin pasar por la tienda y el mismo lenguaje de tipos que el contrato OpenAPI.

**¿Cómo se protegen los datos personales?** Contraseñas con bcrypt, JWT con expiración, token cifrado en el
teléfono (Keychain/Keystore), TLS 1.2+, rol analítico sin acceso a correos, rutas nunca cacheadas en el CDN.

**¿Qué es SDD y en qué se diferencia de TDD?** En SDD la especificación (historias, criterios y contrato
OpenAPI) es el artefacto principal y gobierna el código; las pruebas (TDD) son la forma de verificar que el código cumple la especificación.
