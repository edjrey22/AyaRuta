# 010 · Plan técnico

## Decisiones
1. **Motor 3D: MapLibre GL JS dentro de `react-native-webview`.** Funciona en Expo Go y en compilaciones
   EAS sin módulos nativos (lo probó el prototipo `prototipo_expo_go`). Los edificios se dibujan con capas
   `fill-extrusion` (altura `render_height` de OpenStreetMap) y la ruta va **encima** de los edificios para
   que nunca quede tapada.
2. **Mapa base: teselas vectoriales de OpenStreetMap (OpenFreeMap, ODbL 1.0).** El estilo es propio
   (`src/navigation3d/map/mapStyle.ts`): solo fondo, vías y edificios, con las paletas día y noche. Las URL
   del motor y de las teselas se pueden cambiar por variables `EXPO_PUBLIC_MAPLIBRE_JS` y
   `EXPO_PUBLIC_TILES_URL` para servirlas desde el CDN del proyecto (criterio 10).
3. **Sin cambios de contrato.** La navegación usa la respuesta existente de `GET /api/v1/routes`
   (RF-03/RF-04): `path` (nodos en orden) y `edges` (arista *i* entre `path[i]` y `path[i+1]`, con nombre y
   v/c). Las maniobras, el progreso, la ETA restante y el aviso de tráfico se calculan en el dispositivo; el
   backend solo se vuelve a llamar al recalcular (fuera de ruta).
4. **Dominio puro y probado.** `src/navigation3d/domain/` no importa React Native: geometría (distancia
   haversine, rumbo, proyección sobre la polilínea), maniobras, estado de navegación (reductor puro),
   cámara y tema. Así se prueba con Jest sin dispositivo y se puede reutilizar en web.
5. **Puente app ↔ mapa tipado.** `MapCommand` (app → mapa) y `MapEvent` (mapa → app) en `messages.ts`. El
   WebView solo dibuja: no toma decisiones.
6. **Movimiento accesible.** `AccessibilityInfo.isReduceMotionEnabled()` pone en 0 ms las duraciones de
   `domain/motion.ts`.
7. **Simulación para pruebas y demostración.** Con `EXPO_PUBLIC_NAV_SIMULATION=1` (o el botón «Simular» en
   desarrollo) la posición avanza sobre la ruta a 30 km/h. Maestro usa este modo porque los emuladores no
   reciben GPS real de forma reproducible.

## Paletas (colores del Arco del Triunfo, logo «Arco y espadaña»)
| Elemento | Día | Noche |
|---|---|---|
| Suelo | `#E7E1D7` (moldura cálida) | `#0D1524` |
| Vías | `#FFFFFF` con borde `#B5A999` y nombre | `#3A4D73` con nombre |
| Edificios | `#F4F0EA` moldura, opacidad 0,72 | `#22314D`, opacidad 0,8 |
| Ruta | azul retablo `#2B50AA` → cielo `#3D7CB0`, calzada resaltada | `#3F7BFF` → `#8FB4FF` con halo |
| Tramo recorrido | `#B3ACA2` | `#5A6680` |
| Destino | rojo del arco `#B83A2E` | `#E0675B` |
| Aviso / positivo | ocre `#8A5E0A` / cerro `#3F6B4A` | ocre `#E2AE34` / `#8CC29A` |

La ruta es el único color con croma alto del mapa (prueba en `navTheme.test.ts`): así conserva el resalte.

## Escalabilidad del frontend (criterio 8)
- El costo de dibujar recae en la GPU del teléfono; el servidor no recibe peticiones extra por navegar.
- Teselas y motor estáticos, cacheables en CDN con `Cache-Control` largo.
- Las capas se actualizan con `setData` sobre fuentes existentes (sin recrear el mapa) y las posiciones
  se limitan a una actualización por segundo.
- Módulo `navigation3d/` autocontenido: dominio, mapa y UI separados para que crezca sin tocar el resto.

## Limitación declarada
El contrato entrega `path` como nodos de intersección; en vías curvas la línea va recta entre nodos. Si el
backend agrega la geometría completa de cada arista, basta con usarla en `buildPolyline` sin cambiar la UI.

## Archivos
```
mobile/src/navigation3d/
  domain/geo.ts          distancia, rumbo, proyección sobre polilínea
  domain/maneuvers.ts    maniobras a partir de path + edges
  domain/navState.ts     reductor de navegación (progreso, ETA, fuera de ruta, llegada)
  domain/theme.ts        paletas día/noche y selección automática
  domain/motion.ts       duraciones y reducir movimiento
  map/mapStyle.ts        estilo MapLibre propio
  map/mapHtml.ts         página del WebView
  map/messages.ts        tipos del puente
  map/Map3D.tsx          componente WebView
  components/            ManeuverCard, TripBar, NavNotice
  NavigationScreen.tsx   pantalla (vista previa → navegación → llegada)
  useNavigation.ts       GPS o simulación + reductor
```
