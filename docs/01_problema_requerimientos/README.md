# Criterio 1 · Identificación del problema y requerimientos

## Problema
El Área Metropolitana de Ayacucho (Ayacucho, San Juan Bautista, Carmen Alto, Andrés Avelino Cáceres
Dorregaray y Jesús Nazareno) concentra la congestión en el centro histórico, de calles coloniales
estrechas, con intersecciones semaforizadas que llegan a un grado de saturación de 1,00
(Tenorio-Huarancca et al., 2025). No existe información pública y continua del tráfico: la propia
municipalidad reconoce que no conoce el número de vehículos que circulan (MPH, 2025). Los navegadores
comerciales estiman el tráfico con la densidad de sus usuarios (baja en ciudades intermedias), no
reconocen mototaxis, ignoran los avisos locales en texto (pasacalles, marchas, obras) y desconocen la
programación semafórica. Resultado: las rutas sugeridas llevan a todos a los mismos corredores saturados.

**Problema general (tesis):** ¿De qué manera un sistema inteligente de rutas vehiculares basado en
mapas de calor e IA semántica influye en la eficiencia del desplazamiento vehicular en el Área
Metropolitana de Ayacucho, 2027?

**Solución propuesta:** AyaRuta, aplicativo móvil + API que implementa los módulos M2–M5 de la tesis
y recibe los conteos del módulo M1 (YOLO11 + ByteTrack) o de SUMO.

## Actores
| Actor | Descripción |
|---|---|
| Conductor | Usuario de la app; planifica rutas, ve el mapa de calor, reporta avisos |
| Operador del centro de control | Valida avisos dudosos y carga conteos |
| Módulo de visión / SUMO | Sistemas que envían conteos por arista |
| LLM local (Ollama) | Interpreta avisos en texto libre (opcional) |

## Requerimientos funcionales
| ID | Requerimiento | Prioridad | Endpoint / pantalla |
|---|---|---|---|
| RF-01 | Registrar conductor con correo y contraseña | Alta | `POST /auth/register` · Registro |
| RF-02 | Iniciar sesión con JWT y sesión persistente cifrada | Alta | `POST /auth/login` · Inicio |
| RF-03 | Calcular la ruta más rápida considerando el tráfico pronosticado (15/30/60 min) | Alta | `GET /routes?mode=dynamic` · Mapa |
| RF-04 | Comparar con la ruta habitual (estática) mostrando el ahorro | Alta | `comparison` · Mapa |
| RF-05 | Mostrar el mapa de calor H3 con significancia Gi* | Alta | `GET /heatmap` · Mapa |
| RF-06 | Identificar puntos de saturación crítica (DBSCAN) | Media | `GET /hotspots` |
| RF-07 | Reportar avisos en texto libre interpretados por IA semántica | Alta | `POST /alerts` · Avisos |
| RF-08 | Pronosticar el tiempo de viaje por arista | Media | `GET /edges/{id}/forecast` |
| RF-09 | Validar / descartar avisos (rol operador) | Media | `PATCH /alerts/{id}` |
| RF-10 | Ingerir conteos vehiculares por lotes | Alta | `POST /observations` |
| RF-11 | Consultar indicadores de eficiencia (TT, TTI, % saturado) | Media | `GET /stats` · Perfil |
| RF-12 | Gestionar lugares favoritos | Baja | `/favorites` |
| RF-13 | Planificar rutas sobre la red vial real de los cinco distritos del AMA (OSM) | Alta | spec 006 · `/routes` |
| RF-14 | Construir la red desde datos abiertos reproducibles | Media | spec 006 · `scripts/construir_red_ama.py` |
| RF-15 | Pronosticar con un modelo entrenado con datos reales de tráfico (LargeST) | Alta | spec 007 · `/edges/{id}/forecast` |
| RF-16 | Ajustar la capacidad de las vías por lluvia (Open-Meteo) | Media | spec 007 |
| RF-17 | Dejar en revisión los mensajes que no son incidentes viales | Media | spec 008 · `POST /alerts` |
| RF-18 | Reconocer avisos sin palabras clave exactas (clasificador entrenado) | Media | spec 008 · `POST /alerts` |
| RF-19 | Mostrar la capa de riesgo con siniestros fatales del ONSV y la exposición de la ruta | Media | spec 009 · `/risk` |
| RF-20 | Ver la ruta sobre las calles en 3D antes de salir | Alta | spec 010 · navegación 3D |
| RF-21 | Guiar maniobra por maniobra con información mínima | Alta | spec 010 · `NavigationScreen` |
| RF-22 | Adaptar la vista al día y la noche y respetar «Reducir movimiento» | Media | spec 010 · `navTheme`, `motion` |
| RF-23 | Elegir el tipo de vehículo con una mini imagen | Media | spec 011 · `VehicleSelector` |
| RF-24 | Recordar el vehículo y ajustar la hora de llegada | Media | spec 011 · `useVehicle` |

## Requerimientos no funcionales
| ID | Atributo | Requerimiento medible | Evidencia |
|---|---|---|---|
| RNF-01 | Rendimiento | p95 de `/routes` < 800 ms y de `/heatmap` < 300 ms con 100 usuarios | k6 `load.js` en la red real: 451.0 ms y 267.2 ms |
| RNF-02 | Escalabilidad | Escalar de 3 a 20 réplicas sin cambiar código (API sin estado) | `infra/k8s/base/api-hpa.yaml` |
| RNF-03 | Disponibilidad | 99,5 % mensual; errores 5xx < 1 % | PDB, 3 réplicas, BD con 2 réplicas, alertas Prometheus |
| RNF-04 | Seguridad | Contraseñas bcrypt, JWT, TLS 1.2+, roles, límite de tasa | `infrastructure/security.py`, WAF, `main.py` |
| RNF-05 | Usabilidad | Objetivos táctiles ≥ 48 dp, contraste AA, tipografía hiperlegible, español claro | `mobile/src/theme/tokens.ts` |
| RNF-06 | Mantenibilidad | Cobertura ≥ 85 % backend y ≥ 70 % móvil; lint en CI | 97 % y 95 % |
| RNF-07 | Portabilidad | Android e iOS desde una base de código | Expo / React Native |
| RNF-08 | Tolerancia a fallos | Si Redis o el LLM caen, la API sigue respondiendo | `test_cache_degrades_gracefully…`, `test_ollama_falls_back…` |
| RNF-09 | Datos abiertos | Solo fuentes libres (OSM, COCO, VisDrone, Open-Meteo) | `scripts/importar_osm.py` |

## Historias de usuario
Ver `specs/` (SDD): HU-01 a HU-12 con criterios de aceptación en Gherkin.

## Trazabilidad tesis → sistema
| Objetivo específico | Módulo | Componente |
|---|---|---|
| OE1 Detección y conteo | M1 | Ingesta `/observations` (los conteos llegan del módulo de visión) |
| OE2 Puntos de saturación crítica | M3 | `domain/traffic/spatial.py`, `/heatmap`, `/hotspots` |
| OE3 IA semántica y pronóstico | M4 | `domain/semantic/extraction.py`, `domain/traffic/forecast.py` |
| OE4 Ruteo dinámico | M5 | `domain/traffic/routing.py`, `domain/traffic/bpr.py`, `/routes` |
