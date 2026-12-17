# 010 · Navegación guiada en 3D

**Objetivo de tesis:** OE4 (aplicativo que comunica la ruta dinámica al conductor). Criterios de la rúbrica
que atiende: 7 (interfaz y experiencia de usuario), 4 (SDD), 5 y 6 (pruebas unitarias y E2E) y 8
(escalabilidad del frontend).

Al elegir una ruta, la app pasa **sola** (sin que el conductor lo elija) de la vista de planificación a una
**vista 3D de las calles reales del AMA** (edificios extruidos de OpenStreetMap) y guía al conductor
maniobra por maniobra. La calle por donde va la ruta se ve siempre: vías con borde y nombre, edificios
semitransparentes y la calzada de la ruta resaltada con su ancho. Las animaciones orientan
(qué cambió y hacia dónde mirar), no decoran, y los datos en pantalla se limitan a lo que el conductor
necesita para decidir.

## Historias
- **HU-20** Como conductor quiero ver mi ruta sobre las calles en 3D antes de salir, para reconocer por
  dónde voy a pasar.
- **HU-21** Como conductor quiero que la app me guíe maniobra por maniobra mientras manejo, con la
  información mínima y legible de un vistazo, para no distraerme.
- **HU-22** Como conductor quiero que la vista se adapte al día y a la noche y respete mi preferencia de
  reducir el movimiento, para usarla con comodidad en cualquier momento.

## Reglas de contenido (datos puntuales)
1. En navegación se muestran como máximo **tres bloques**: la próxima maniobra (distancia, giro y calle),
   un solo aviso contextual y la barra del viaje (minutos restantes, hora de llegada y distancia).
2. Distancias redondeadas: a 10 m por debajo de 1 km y a 0,1 km por encima. Minutos enteros (mínimo 1).
3. El aviso contextual solo aparece si cambia la decisión del conductor: un tramo saturado (v/c ≥ 0,85)
   por delante o haberse salido de la ruta. Nunca se muestran dos avisos a la vez; manda el de mayor
   prioridad (fuera de ruta > tráfico).
4. «Luego, a la …» solo aparece si la segunda maniobra está a menos de 150 m de la primera.

## Reglas de movimiento (animaciones que atrapan sin sobrecargar)
| Momento | Animación | Duración |
|---|---|---|
| Se calcula la ruta | La línea se dibuja del origen al destino y la cámara se inclina a 3D | 900 ms |
| Iniciar navegación | La cámara vuela detrás del conductor (inclinación 60°) | 1200 ms |
| En marcha | La flecha, la cámara y el trazo avanzan cuadro a cuadro, sin pausas ni saltos; el rumbo gira suave en las esquinas | interpolación continua de 1150 ms entre lecturas de 1 s |
| Cambia la maniobra | La tarjeta se desliza y cambia el texto | 250 ms |
| Llegada | Pulso único en el destino y tarjeta de llegada | 600 ms |

Nunca hay más de una animación de cámara a la vez, ni animaciones en bucle mientras se maneja. Con
«Reducir movimiento» activado en el sistema, todas las transiciones son instantáneas.

## Criterios de aceptación
```gherkin
Escenario: vista previa 3D de la ruta (HU-20)
  Dada una ruta calculada por GET /api/v1/routes
  Cuando el conductor elige origen y destino
  Entonces se abre sola la vista 3D, sin un paso intermedio para elegirla
  Y el mapa muestra las vías con su nombre, los edificios extruidos y la ruta sobre su calle, inclinada en 3D
  Y la hoja inferior muestra solo minutos, hora de llegada, distancia y el botón «Iniciar navegación»

Escenario: maniobras derivadas de la ruta (HU-21)
  Dada la ruta con su lista de nodos (path) y aristas (edges) del contrato
  Cuando el rumbo cambia más de 30° entre dos tramos
  Entonces se genera una maniobra «gira a la derecha/izquierda» (o «gira levemente» entre 30° y 60°)
  Y la calle de la maniobra es el nombre de la arista siguiente
  Y la última maniobra es «llegas a tu destino»

Escenario: guía en marcha (HU-21)
  Dado que la navegación está iniciada
  Cuando llega una nueva posición del GPS a menos de 40 m de la ruta
  Entonces la tarjeta muestra la distancia a la próxima maniobra redondeada
  Y la barra del viaje recalcula minutos restantes, hora de llegada y distancia restante
  Y el tramo ya recorrido se pinta en gris
  Y la flecha, la cámara y el trazo avanzan de forma continua, sin detenerse entre lecturas ni retroceder

Escenario: fuera de ruta (HU-21)
  Cuando la posición queda a más de 40 m de la ruta en dos lecturas seguidas
  Entonces aparece el aviso «Fuera de ruta» con el botón «Recalcular»

Escenario: llegada (HU-21)
  Cuando la posición queda a menos de 25 m del destino
  Entonces la navegación termina y se muestra «Llegaste» con la hora real de llegada

Escenario: tema y movimiento (HU-22)
  Dado el modo de tema «automático»
  Cuando la hora local está entre las 18:00 y las 05:59
  Entonces el mapa y las tarjetas usan el tema noche; en otro caso, el tema día
  Y si el sistema pide reducir el movimiento, las transiciones de cámara duran 0 ms
```
Pruebas: `navGeometry.test.ts`, `maneuvers.test.ts`, `navState.test.ts`, `navTheme.test.ts`,
`mapStyle.test.ts`, `NavigationScreen.test.tsx`, `05_navegacion_3d.yaml`.
