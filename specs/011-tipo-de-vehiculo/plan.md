# 011 · Plan técnico

## Decisiones
1. **Mini imágenes en SVG dentro del código** (`mobile/src/vehicles/vehicles.ts`). Son vistas laterales de
   48 × 32 en estilo plano, sin degradados, con los colores del logo. El mismo texto SVG se dibuja en la app
   con `react-native-svg` (`SvgXml`, incluido en Expo Go) y se envía tal cual al mapa 3D del WebView. Un solo
   origen evita que la imagen del selector y la del mapa se separen.
2. **Sin cambios de contrato ni de backend.** El vehículo no viaja al servidor: la ruta y su ETA siguen
   viniendo de `GET /api/v1/routes`. Para la bicicleta la ETA se calcula en el dispositivo
   (`vehicleEta`), y la barra del viaje escala el tiempo restante con el mismo factor.
3. **Preferencia local.** `useVehicle` guarda la elección con `expo-secure-store`, que la app ya usa para
   la sesión: no se agrega otra dependencia de almacenamiento.
4. **Animaciones con `Animated` y el controlador nativo** (`useNativeDriver: true`): transformaciones y
   opacidad, sin rehacer el diseño en cada cuadro. Las duraciones están en `src/vehicles/motion.ts` y
   `useReduceMotion` las pone en 0.
5. **Placa del vehículo en el mapa:** un segundo marcador de MapLibre anclado a la posición de la flecha,
   siempre de frente a la pantalla (`pitchAlignment: viewport`), para que la imagen no se deforme con la
   inclinación ni gire con el rumbo. Orden nueva del puente: `setVehicle { svg, label, animate }`.

## Paleta de las mini imágenes
| Vehículo | Colores |
|---|---|
| Auto | carrocería rojo del arco `#B83A2E`, ventanas moldura `#F4F0EA` |
| Mototaxi | toldo `#B83A2E`, cabina ocre `#E2AE34`, estructura índigo `#14213D` |
| Moto | cuerpo verde cerro `#3F6B4A` |
| Combi | moldura con franja `#B83A2E` y ventanas cielo `#3D7CB0` |
| Bicicleta | cuadro `#3F6B4A`, ruedas `#14213D` |

## Escalabilidad del frontend (criterio 8)
Agregar un vehículo es una entrada más en `VEHICLES` (id, nombre, velocidad si no es motorizado y SVG): el
selector, la espera, la vista previa y el mapa lo toman sin otros cambios. El módulo `src/vehicles/` no
depende de la navegación; la navegación solo recibe el `VehicleId`.
