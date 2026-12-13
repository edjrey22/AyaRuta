# Criterio 7 · Interfaz y experiencia de usuario

## Mockups
`mockups/` contiene las cinco pantallas renderizadas con **datos reales de la API** (mapa de calor y
rutas calculadas por el backend): inicio de sesión, mapa de calor, ruta recomendada, reportar aviso y
perfil. `mockups/00_panel_pantallas.png` las reúne en una lámina.

## Concepto visual
- **Rampa de congestión "cochinilla"**: de rosa pálido a carmín profundo, inspirada en el tinte
  tradicional de los textiles ayacuchanos. Es una escala secuencial de un solo tono (legible para
  daltónicos) y da identidad local.
- **Azul retablo** (#2B50AA) para la ruta recomendada: contrasta con toda la rampa carmín.
- **Atkinson Hyperlegible**: tipografía diseñada para máxima distinción entre caracteres; el
  conductor lee la ETA de un vistazo.
- **El número es el protagonista**: la ETA en 62 pt; lo demás es secundario.

## Tokens (`mobile/src/theme/tokens.ts`)
| Token | Valor | Uso |
|---|---|---|
| mist | #EEF2F6 | fondo |
| ink | #14213D | texto |
| route | #2B50AA | ruta, acciones |
| ok | #1F7A5A | ahorro, confirmaciones |
| heat0…heat4 | #F6DCE5 → #6E0B33 | congestión |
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
