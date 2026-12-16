/** Paletas del mapa 3D (spec 007, plan: «Paletas»). Derivan de los tokens de la app. */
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
  destination: string;
  /** Colores de las tarjetas sobre el mapa. */
  card: string;
  ink: string;
  inkSoft: string;
  accent: string;
  warn: string;
}

export const DAY: MapPalette = {
  name: 'day', background: '#E9EEF3', road: '#FFFFFF', roadCasing: '#D3DAE3', building: '#FFFFFF',
  buildingOpacity: 0.92, route: '#3D6BE0', routeEnd: '#6F95F0', routeDone: '#AEB8C7', routeGlow: false,
  destination: '#B01E57', card: '#FFFFFF', ink: '#14213D', inkSoft: '#4A5672', accent: '#2B50AA', warn: '#9A5B00',
};

export const NIGHT: MapPalette = {
  name: 'night', background: '#0D1524', road: '#26344F', roadCasing: '#0D1524', building: '#2A3A5A',
  buildingOpacity: 0.95, route: '#3F7BFF', routeEnd: '#8FB4FF', routeDone: '#46536B', routeGlow: true,
  destination: '#E04A86', card: '#16223A', ink: '#F2F5FA', inkSoft: '#A9B6CC', accent: '#3F6FE0', warn: '#FFB35C',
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
