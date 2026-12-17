/**
 * Tipos de vehículo (spec 011). Cada uno tiene su mini imagen (SVG de vista lateral, 48×32) con la paleta
 * del Arco del Triunfo. El mismo SVG se usa en la app (react-native-svg) y como marcador del mapa 3D.
 */
export type VehicleId = 'auto' | 'mototaxi' | 'moto' | 'combi' | 'bicicleta';

export interface Vehicle {
  id: VehicleId;
  label: string;
  /** Si es motorizado, usa la ETA del backend (modelo de tráfico); si no, su velocidad propia. */
  motorized: boolean;
  /** Velocidad de referencia (km/h) cuando no es motorizado. */
  speedKmh?: number;
  svg: string;
}

const INK = '#14213D';
const ARCO = '#B83A2E';
const MOLDURA = '#F4F0EA';
const FACHADA = '#E2AE34';
const CERRO = '#3F6B4A';
const wheel = (cx: number, cy = 26, r = 4.5) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.4}" fill="${MOLDURA}"/>`;
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="32" viewBox="0 0 48 32">${body}</svg>`;

export const VEHICLES: Vehicle[] = [
  {
    id: 'auto', label: 'Auto', motorized: true,
    svg: svg(`<path d="M5 24 V18 Q5 15 8 14.5 L14 13.5 L19 8 Q20 7 22 7 H31 Q33 7 34.5 8.5 L39 13.5 Q44 14 44 18 V24 Z" fill="${ARCO}"/>`
      + `<path d="M20.5 9.5 H26 V13.5 H16.5 Z M28 9.5 H31.5 L35 13.5 H28 Z" fill="${MOLDURA}"/>${wheel(13)}${wheel(36)}`),
  },
  {
    id: 'mototaxi', label: 'Mototaxi', motorized: true,
    svg: svg(`<path d="M15 6 H40 Q42 6 42 8 V10 H15 Z" fill="${ARCO}"/><path d="M17 10 V20 M40 10 V20" stroke="${INK}" stroke-width="2"/>`
      + `<path d="M12 24 V20 Q12 18 14 18 H42 Q44 18 44 20 V24 Z" fill="${FACHADA}"/><path d="M4 22 L12 17 L14 20 L8 24 Z" fill="${FACHADA}"/>`
      + `${wheel(7, 26, 4)}${wheel(36)}`),
  },
  {
    id: 'moto', label: 'Moto', motorized: true,
    svg: svg(`<path d="M11 26 L20 20 M37 26 L32.5 11" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`
      + `<path d="M15 21 L19 14.5 H30 L34 18.5 L30.5 22 H18 Z" fill="${CERRO}"/><rect x="15" y="11.5" width="10" height="3.4" rx="1.7" fill="${INK}"/>`
      + `<path d="M30 10 H35" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><circle cx="35.5" cy="15" r="2" fill="${FACHADA}"/>${wheel(11)}${wheel(37)}`),
  },
  {
    id: 'combi', label: 'Combi', motorized: true,
    svg: svg(`<path d="M3 24 V10 Q3 6 7 6 H38 Q41 6 43 9 L46 15 V24 Z" fill="${MOLDURA}" stroke="${INK}" stroke-width="1.2"/>`
      + `<rect x="3.6" y="17" width="41.8" height="3" fill="${ARCO}"/><path d="M7 9 H14 V14 H7 Z M16 9 H23 V14 H16 Z M25 9 H32 V14 H25 Z M34 9 H39 L42.5 14 H34 Z" fill="#3D7CB0"/>`
      + `${wheel(11)}${wheel(37)}`),
  },
  {
    id: 'bicicleta', label: 'Bicicleta', motorized: false, speedKmh: 15,
    svg: svg(`<circle cx="11" cy="22" r="7" fill="none" stroke="${INK}" stroke-width="2.4"/><circle cx="37" cy="22" r="7" fill="none" stroke="${INK}" stroke-width="2.4"/>`
      + `<path d="M11 22 L19 12 H31 L37 22 M19 12 L24 22 H11 M24 22 L31 12 M17 9 H22 M31 12 L30 7 H34" stroke="${CERRO}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  },
];

export const DEFAULT_VEHICLE: VehicleId = 'auto';

export function vehicleById(id: VehicleId | string | null | undefined): Vehicle {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

/**
 * ETA para el vehículo elegido. Los motorizados comparten el modelo de tráfico del backend (BPR/HCM);
 * la bicicleta no depende de la congestión y usa su velocidad de referencia.
 */
export function vehicleEta(v: Vehicle, route: { eta_s: number; distance_m: number }): number {
  if (v.motorized || !v.speedKmh) return route.eta_s;
  return route.distance_m / (v.speedKmh / 3.6);
}
