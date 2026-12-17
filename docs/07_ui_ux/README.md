# Criterio 7 · Interfaz y experiencia de usuario

## Mockups
`mockups/` contiene las cinco pantallas renderizadas con **datos reales de la API** (mapa de calor y
rutas calculadas por el backend): inicio de sesión, mapa de calor, ruta recomendada, reportar aviso y
perfil. `mockups/00_panel_pantallas.png` las reúne en una lámina.

## Logo
![Logotipo de AyaRuta](logo/ayaruta_logotipo.png)

La A de «AyaRuta» es el **Arco del Triunfo de Ayacucho**: cuerpo rojo, moldura blanca, espadaña con
reloj y pináculos, y un camino que pasa bajo el arco. El ícono de la app pone el arco frente al cielo
azul y el cerro verde de Huamanga. `logo/` reúne los SVG (claro, oscuro, transparente, ícono), la
lámina de presentación, la animación (`ayaruta_logo_animado.mp4`/`.gif`) y el script que los genera
(`generar_logo.py`, con la tipografía Atkinson Hyperlegible convertida a trazos).

## Concepto visual
- **Paleta del Arco del Triunfo**: rojo del arco (#B83A2E), blanco de las molduras (#F4F0EA), amarillo
  ocre de las fachadas (#E2AE34), verde del cerro (#3F6B4A) y azul del cielo (#3D7CB0), tomados de una
  fotografía del arco y su calle.
- **Rampa de congestión del ocre al rojo del arco**: de amarillo pálido a rojo profundo. Es una escala
  secuencial cálida (la luminosidad baja paso a paso, legible para daltónicos) que armoniza con la marca.
- **Azul retablo** (#2B50AA) para la ruta recomendada: es el único tono frío y saturado de la interfaz,
  así que la ruta siempre resalta sobre la rampa cálida y la marca.
- **Atkinson Hyperlegible**: tipografía diseñada para máxima distinción entre caracteres; el
  conductor lee la ETA de un vistazo.
- **El número es el protagonista**: la ETA en 62 pt; lo demás es secundario.

## Tokens (`mobile/src/theme/tokens.ts`)
| Token | Valor | Uso |
|---|---|---|
| arco · moldura · fachada · cerro · cielo | #B83A2E · #F4F0EA · #E2AE34 · #3F6B4A · #3D7CB0 | marca (logo, ícono, splash) |
| mist | #F3F1EC | fondo (blanco cálido de piedra) |
| ink | #14213D | texto (16:1 sobre blanco) |
| route | #2B50AA | ruta, acciones (7,4:1) |
| ok | #3F6B4A | ahorro, confirmaciones (6,2:1) |
| warn | #8A5E0A | avisos en revisión (5,7:1) |
| danger | #A12C22 | errores (7,2:1) |
| heat0…heat4 | #FBEFCB → #6B1A14 | congestión |
| type scale | 13 / 16 / 20 / 25 / 39 (razón 1,25) | jerarquía |
| touch | 48 dp | objetivo táctil mínimo |

## Heurísticas de Nielsen aplicadas
| Heurística | Aplicación |
|---|---|
| Visibilidad del estado | "Calculando la ruta con el tráfico de los próximos 15 min…", avisos "en revisión" |
| Lenguaje del usuario | "Tu ruta habitual", "Sin pase", "Paso restringido" (no "v/c" ni "severity") |
| Control y libertad | "Nueva ruta", "Ocultar ruta habitual" |
| Prevención de errores | Validación local antes de enviar; botón deshabilitado si el aviso es muy corto |
| Reconocer antes que recordar | Lugares de referencia y plantillas rápidas de avisos |
| Mensajes de error útiles | Dicen qué pasó y qué hacer ("Revisa tus datos móviles") |

## Accesibilidad
`accessibilityLabel`/`Role`/`State` en botones y campos, `accessibilityLiveRegion` en mensajes,
objetivos de 48 dp, contraste AA del texto sobre fondo, la congestión nunca depende solo del color
(leyenda con extremos rotulados y textos de nivel).

## Navegación guiada en 3D (spec 010)
Al elegir una ruta, la app pasa a una vista 3D con los edificios reales de OpenStreetMap y guía al
conductor maniobra por maniobra (`mobile/src/navigation3d/`). Láminas en `mockups/navegacion_3d/`:
`propuesta_visual.png` (dirección aprobada por el autor: tema automático día/noche), las capturas de la
pantalla real de la app en el navegador (`app_*.png`, `app_panel.png`: vista previa y en marcha, día y noche,
con la simulación del recorrido) y los renders del mapa (`mapa_*.png`).

| Decisión | Motivo |
|---|---|
| Como máximo tres bloques en pantalla: maniobra, un aviso y la barra del viaje | Se lee de un vistazo; nada compite con el camino |
| Distancias redondeadas (10 m / 0,1 km) y minutos enteros | Precisión que el conductor puede usar, no ruido |
| Un único aviso con prioridad (fuera de ruta > tráfico lento) | Evita la sobrecarga de alertas |
| La ruta se dibuja encima de los edificios y lo recorrido se apaga en gris | La ruta nunca queda tapada; el avance se ve sin leer |
| Tema automático: claro de día, noche desde las 18:00, con botón para fijarlo | Legible bajo el sol de Ayacucho y sin encandilar de noche |
| La vista 3D se abre sola al elegir la ruta | Es la vista por defecto, no una opción más |
| Vías con borde y nombre, edificios translúcidos y la calzada de la ruta resaltada | El conductor ve por qué calle va, no una línea sobre los techos |
| Avance continuo cuadro a cuadro de la flecha, la cámara y el trazo (sin pausas entre lecturas del GPS) | Movimiento fluido; medido a 33 m/s constantes en la simulación |
| Animaciones breves y con propósito (dibujo de la ruta 900 ms, cámara 1200 ms, tarjeta 250 ms) | Orientan sin distraer; ninguna anima en bucle |
| «Reducir movimiento» del sistema vuelve instantáneas todas las transiciones | Accesibilidad (WCAG 2.3.3) |
| Contraste AA verificado por prueba (`navTheme.test.ts`) en ambos temas | Accesibilidad comprobable |

Heurísticas: visibilidad del estado (distancia a la maniobra y lo recorrido), control y libertad («Salir»,
«Recalcular», tema), prevención de errores (aviso «Fuera de ruta» tras dos lecturas para no alarmar por
ruido del GPS), estética minimalista (solo lo esencial).

## Tipo de vehículo y animaciones (spec 011)
- **«¿En qué vas?»**: auto, mototaxi, moto, combi o bicicleta, cada uno con su mini imagen plana en los
  colores del logo (rojo del arco, moldura, ocre, verde del cerro e índigo). La elección se recuerda en el
  dispositivo y el vehículo acompaña todo el viaje.
- **Animaciones que responden a la persona**, cortas y con el controlador nativo: el vehículo elegido entra
  rodando (320 ms); mientras se calcula la ruta, recorre una pista punteada; en la vista previa 3D su placa
  aparece con un rebote; en el mapa flota sobre la flecha. Nada se anima al abrir una pantalla.
- **Dato puntual por vehículo**: los motorizados comparten la ETA del modelo de tráfico; la bicicleta usa
  15 km/h, porque no depende de la congestión.
- **Accesibilidad**: el selector es un grupo de opciones (`radiogroup`/`radio`) con el nombre del vehículo;
  la imagen es decorativa y queda oculta al lector de pantalla. Con «Reducir movimiento» no hay animaciones.
- Mockup: `mockups/vehiculos/`.

## Figma y Canva
- **Figma (editable):** https://www.figma.com/design/OA1NBJIV3dMNnGRJ6y7AYk  
  Archivo «AyaRuta · Mockups» en el equipo personal. Contiene las 5 pantallas construidas como capas
  editables (no imágenes), una colección de variables «AyaRuta · tokens» con la paleta del sistema de diseño
  y componentes reutilizables: Botón (Primario/Secundario), Chip (Activo/Inactivo), Campo de texto y
  Barra de pestañas. Tipografía Atkinson Hyperlegible, igual que la app.
  La sección **Navegación 3D** agrega las pantallas 06 a 09 (vista previa y en marcha, día y noche) y sus
  componentes con variantes `Tema=Día/Noche`: Tarjeta de maniobra, Luego, Barra del viaje, Aviso de tráfico,
  Hoja de vista previa y Botón de tema. Las variables `mapa/*` y `noche/*` amplían la colección de tokens
  (el plan gratuito de Figma admite un solo modo, por eso el tema noche va como variables propias).
- **Canva:** no se usó porque la cuenta no tenía créditos disponibles para crear diseños.
- **Higgsfield:** el conector disponible es de solo lectura (no genera ni sube imágenes).
- Los PNG de esta carpeta (`mockups/`) se generaron desde HTML con los mismos tokens y sirven como respaldo.
