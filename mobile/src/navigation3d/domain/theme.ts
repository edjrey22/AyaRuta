/**
 * Paletas del mapa 3D (spec 010, plan: «Paletas»). Toman los colores del Arco del Triunfo de Ayacucho
 * (logo «Arco y espadaña»): molduras blancas cálidas para el suelo y los edificios, rojo del arco para el
 * destino, ocre de las fachadas para los avisos y verde del cerro para lo positivo. La ruta sigue en azul
 * retablo: es el único azul saturado del mapa, así conserva el resalte.
 */
export interface MapPalette {
  name: 'day' | 'night';
  background: string;
  road: string;
  roadCasing: string;
  building: string;
  buildingOpacity: number;
  route: string;
  routeEnd: string;
  routeDone: string;
  routeGlow: boolean;
  /** Nombre de las calles sobre el mapa. */
  label: string;
  labelHalo: string;
  destination: string;
  /** Colores de las tarjetas sobre el mapa. */
  card: string;
  ink: string;
  inkSoft: string;
  accent: string;
  warn: string;
  /** Estado positivo («Camino más rápido ahora»). */
  ok: string;
}

export const DAY: MapPalette = {
  name: 'day', background: '#E7E1D7', road: '#FFFFFF', roadCasing: '#B5A999', building: '#F4F0EA',
  buildingOpacity: 0.72, route: '#2B50AA', routeEnd: '#3D7CB0', routeDone: '#B3ACA2', routeGlow: false,
  label: '#5B5046', labelHalo: '#FFFFFF',
  destination: '#B83A2E', card: '#FFFFFF', ink: '#14213D', inkSoft: '#4A5672', accent: '#2B50AA', warn: '#8A5E0A',
  ok: '#3F6B4A',
};

export const NIGHT: MapPalette = {
  name: 'night', background: '#0D1524', road: '#3A4D73', roadCasing: '#0A111D', building: '#22314D',
  buildingOpacity: 0.8, route: '#3F7BFF', routeEnd: '#8FB4FF', routeDone: '#5A6680', routeGlow: true,
  label: '#C4CEDF', labelHalo: '#0D1524',
  destination: '#E0675B', card: '#16223A', ink: '#F4F0EA', inkSoft: '#A9B6CC', accent: '#3F6FE0', warn: '#E2AE34',
  ok: '#8CC29A',
};

export type ThemeMode = 'auto' | 'day' | 'night';

/** Noche de 18:00 a 05:59 (en Ayacucho oscurece cerca de las 18:00 todo el año). */
export function isNight(now: Date): boolean {
  const h = now.getHours();
  return h >= 18 || h < 6;
}

export function resolvePalette(mode: ThemeMode, now: Date = new Date()): MapPalette {
  if (mode === 'day') return DAY;
  if (mode === 'night') return NIGHT;
  return isNight(now) ? NIGHT : DAY;
}

export const nextThemeMode = (m: ThemeMode): ThemeMode => (m === 'auto' ? 'day' : m === 'day' ? 'night' : 'auto');

export const themeModeLabel: Record<ThemeMode, string> = { auto: 'Automático', day: 'Día', night: 'Noche' };
