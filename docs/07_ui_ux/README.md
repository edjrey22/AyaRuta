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

## Figma y Canva
- **Figma (editable):** https://www.figma.com/design/OA1NBJIV3dMNnGRJ6y7AYk  
  Archivo «AyaRuta · Mockups» en el equipo personal. Contiene las 5 pantallas construidas como capas
  editables (no imágenes), una colección de variables «AyaRuta · tokens» con la paleta del sistema de diseño
  y componentes reutilizables: Botón (Primario/Secundario), Chip (Activo/Inactivo), Campo de texto y
  Barra de pestañas. Tipografía Atkinson Hyperlegible, igual que la app.
- **Canva:** no se usó porque la cuenta no tenía créditos disponibles para crear diseños.
- **Higgsfield:** el conector disponible es de solo lectura (no genera ni sube imágenes).
- Los PNG de esta carpeta (`mockups/`) se generaron desde HTML con los mismos tokens y sirven como respaldo.
