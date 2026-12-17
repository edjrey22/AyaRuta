/**
 * Sistema de diseño de AyaRuta.
 * - Tipografía: Atkinson Hyperlegible (diseñada para máxima legibilidad: el conductor lee de un vistazo).
 * - Paleta de marca tomada del Arco del Triunfo de Ayacucho y su entorno: rojo del arco, blanco de
 *   las molduras, amarillo ocre de las fachadas, verde del cerro y azul del cielo.
 * - Rampa de congestión del ocre de las fachadas al rojo del arco: de amarillo pálido (fluido) a rojo
 *   profundo (saturación crítica).
 * - Azul retablo para la ruta recomendada: es el color de más contraste frente a toda la rampa cálida,
 *   así la ruta siempre resalta sobre el mapa de calor.
 * Contraste sobre blanco (WCAG): ink 16:1, inkSoft 7,3:1, route 7,4:1, danger 7,2:1, ok 6,2:1, warn 5,7:1.
 */
export const colors = {
  // marca (Arco del Triunfo)
  arco: '#B83A2E', // rojo del arco: acento de marca
  arcoDeep: '#A12C22', // rojo del arco para texto sobre fondo claro
  moldura: '#F4F0EA', // blanco de las molduras
  fachada: '#E2AE34', // amarillo ocre de las fachadas (solo rellenos, no texto)
  fachadaText: '#8A5E0A', // ocre para texto sobre fondo claro
  cerro: '#3F6B4A', // verde del cerro
  cielo: '#3D7CB0', // azul del cielo (decorativo)
  // interfaz
  mist: '#F3F1EC', // fondo: blanco cálido de piedra
  surface: '#FFFFFF',
  ink: '#14213D', // texto principal (índigo)
  inkSoft: '#4A5672',
  line: '#DDD8CF',
  route: '#2B50AA', // azul retablo: ruta recomendada (el color que más resalta)
  routeAlt: '#8E9AB5', // ruta habitual (estática)
  ok: '#3F6B4A', // ahorro de tiempo / confirmaciones (verde del cerro)
  warn: '#8A5E0A',
  danger: '#A12C22',
  // rampa de congestión (fachada → arco)
  heat0: '#FBEFCB',
  heat1: '#F2C35A',
  heat2: '#E07B3C',
  heat3: '#B83A2E',
  heat4: '#6B1A14',
} as const;

export const font = {
  regular: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
} as const;

// Escala tipográfica modular (razón 1,25) sobre 16 pt
export const type = {
  caption: 13,
  body: 16,
  lead: 20,
  title: 25,
  display: 39, // minutos de la ETA: el dato que se lee en un vistazo
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 6, m: 12, sheet: 22 } as const;
// Objetivo táctil mínimo 48 dp (WCAG 2.5.5 / Material) — se usa en un vehículo detenido
export const touch = 48;
