/**
 * Sistema de diseño de AyaRuta.
 * - Tipografía: Atkinson Hyperlegible (diseñada para máxima legibilidad: el conductor lee de un vistazo).
 * - Rampa de congestión inspirada en la cochinilla, el tinte carmín tradicional de los textiles
 *   ayacuchanos: de rosa pálido (fluido) a carmín profundo (saturación crítica).
 * - Azul retablo para la ruta recomendada: contrasta con toda la rampa carmín.
 */
export const colors = {
  mist: '#EEF2F6', // fondo: niebla de altura
  surface: '#FFFFFF',
  ink: '#14213D', // texto principal (índigo)
  inkSoft: '#4A5672',
  line: '#D5DCE6',
  route: '#2B50AA', // azul retablo: ruta recomendada
  routeAlt: '#8E9AB5', // ruta habitual (estática)
  ok: '#1F7A5A', // ahorro de tiempo / confirmaciones
  warn: '#B7791F',
  danger: '#9E1446',
  // rampa de congestión (cochinilla)
  heat0: '#F6DCE5',
  heat1: '#EBA3BC',
  heat2: '#D45A87',
  heat3: '#B01E57',
  heat4: '#6E0B33',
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
