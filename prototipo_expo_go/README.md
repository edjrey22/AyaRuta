# AyaRuta: prototipo 3D para Expo Go

![Logotipo de AyaRuta](../docs/07_ui_ux/logo/ayaruta_logotipo.png)

Prototipo ejecutable del aplicativo **AyaRuta**. Funciona en el teléfono con **Expo Go**, sin servidor propio:
toda la lógica de la tesis (BPR, demora del HCM, H3 + Getis-Ord Gi\*, A\* con peso dinámico y avisos)
corre en el dispositivo sobre la red vial real de Ayacucho tomada de OpenStreetMap.

Aspecto tipo Google Maps (barra de búsqueda, capas, botones flotantes y hoja inferior) con enfoque 3D:

- Cámara inclinada 58° con **edificios extruidos** de OpenStreetMap (teselas vectoriales de OpenFreeMap).
- **Líneas de tráfico** de verde a rojo, como en los navegadores; las calles locales fluidas no se pintan.
- Ruta dinámica (azul) frente a la ruta habitual (gris discontinua), con tiempo, llegada, demora por tráfico,
  tramos saturados y avisos evitados.
- Resumen en lenguaje sencillo (tráfico en avenidas, zonas con tráfico intenso, clima). El análisis espacial
  H3 + Gi\* corre por dentro y no se dibuja: el usuario solo ve el mapa, el tráfico y su ruta.
- Pronóstico a +15, +30 y +60 min, lluvia de Open-Meteo, semáforos, búsqueda de calles y lugares,
  reporte de avisos (cierre, marcha, obra, pasacalle, accidente) y botón 2D/3D.

## Cómo abrirlo en el teléfono

1. Instala **Expo Go** (Play Store o App Store). El proyecto usa **Expo SDK 58**: Expo Go debe estar actualizado.
2. En la computadora, con Node.js 20 o superior:
   ```bash
   cd prototipo_expo_go
   npm install
   npx expo start
   ```
3. Escanea el código QR con Expo Go (Android) o con la cámara (iOS). El teléfono y la computadora deben estar
   en la misma red Wi-Fi; si no, usa `npx expo start --tunnel`.
4. El teléfono necesita internet para el mapa base, la red en vivo de Overpass y la lluvia de Open-Meteo.
   Si Overpass no responde, la app usa el extracto de OpenStreetMap incluido y lo avisa en pantalla.

También corre en el navegador: `npx expo start --web`.

## Datos abiertos (Tabla 4 de la tesis)

| Dato | Fuente | Licencia | Uso en el prototipo |
|---|---|---|---|
| Red vial, sentidos, velocidades y nombres de calles | OpenStreetMap (Overpass API en vivo; extracto incluido de la distribución de Overture Maps, release 2026-11-18.0, versión OSM del 2026-11-07) | ODbL 1.0 | Grafo de ruteo, búsqueda |
| Semáforos (`highway=traffic_signals`) | OpenStreetMap | ODbL 1.0 | Demora d₁ del HCM (69 semáforos) |
| Lugares de interés (colegios, universidades, salud, terminales, plazas) | OpenStreetMap | ODbL 1.0 | Atracción de viajes y búsqueda |
| Edificios en 3D y mapa base | OpenStreetMap vía OpenFreeMap | ODbL 1.0 | Vista 3D |
| Lluvia por hora | Open-Meteo | CC BY 4.0 | Reduce la capacidad (factor del HCM) |

**Limitación declarada.** La tesis obtiene el flujo por arista de la simulación de Ayacucho en SUMO. Mientras esa
simulación no esté disponible, el prototipo estima la demanda con un perfil horario y la atracción de los lugares
de OSM (`src/domain/traffic.ts`). Los tiempos son, por tanto, de demostración; el código de las ecuaciones es el
definitivo y basta con sustituir la demanda por los conteos de SUMO o del módulo de visión.

Para regenerar el extracto incluido:

```bash
pip install pyarrow shapely
python scripts/descargar_osm_overture.py <carpeta_salida>
python scripts/construir_snapshot_overture.py <carpeta_salida> src/data/ayacucho_osm.json
```

## Estructura

```
App.tsx                      fuentes Atkinson Hyperlegible y pantalla principal
src/domain/                  graph (OSM → grafo), traffic (BPR, HCM, lluvia, avisos),
                             hex (H3 + Gi*), routing (A*, peso dinámico), places, alerts, format
src/services/openData.ts     Overpass (OSM) y Open-Meteo
src/map/mapHtml.ts           página MapLibre GL JS: edificios 3D, tráfico, rutas, semáforos y avisos
src/map/Map3D.tsx            WebView (Android/iOS); Map3D.web.tsx usa un iframe en la web
src/hooks/useAyaRuta.ts      estado: datos, hora y pronóstico, avisos, rutas
src/screens/MapScreen.tsx    interfaz tipo Google Maps
__tests__/                   24 pruebas (ecuaciones, grafo real, servicios, interfaz)
docs/capturas/               capturas de la versión web
docs/logo/                   logo de Ruta (SVG y PNG); los íconos de la app están en assets/
```

Expo Go no admite librerías nativas de mapas 3D (Mapbox o MapLibre nativo requieren una *development build*),
por eso el mapa es MapLibre GL JS dentro de `react-native-webview`, que sí viene en Expo Go.

## Verificación

- `npm test`: 24 pruebas pasan; cobertura de líneas 87 %.
- `npx tsc --noEmit`: sin errores.
- `npx expo export --platform android`: el paquete Hermes compila (3,1 MB).
- En la red de OSM, a las 18:30, la ruta de la Plaza Mayor al noreste tarda 6,8 min frente a 7,4 min de la
  ruta habitual; el cálculo completo (grafo, estados, H3 y Gi\*) toma unos 230 ms en una computadora.

Las capturas de `docs/capturas` se tomaron en un entorno sin acceso al mapa base, por eso el fondo es liso;
en el teléfono se ven las calles, el agua, los parques y los edificios en 3D de OpenStreetMap.

## Logo

El símbolo es una «R» trazada como una calle con su línea discontinua: empieza en el punto de partida (azul)
y termina en el destino (rosa cochinilla, el color de la grana de Ayacucho), sobre el azul tinta del sistema
de diseño. El nombre usa Atkinson Hyperlegible Bold, la misma tipografía de la app. Fuente editable:
`docs/logo/ruta_logo.svg`.
