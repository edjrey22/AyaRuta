import type { LngLat } from './geo';

/** Duraciones de la spec 010 («Reglas de movimiento»), en milisegundos. */
export const MOTION = {
  routeDraw: 900,
  startNavigation: 1200,
  /** Algo más que el intervalo del GPS (1 s): la siguiente lectura llega antes de que el avance se detenga. */
  follow: 1150,
  cardSwap: 250,
  arrive: 600,
} as const;

export type MotionKey = keyof typeof MOTION;

/** Con «Reducir movimiento» del sistema, todo es instantáneo. */
export function duration(key: MotionKey, reduceMotion: boolean): number {
  return reduceMotion ? 0 : MOTION[key];
}

export interface CameraTarget {
  center: LngLat;
  bearing: number;
  pitch: number;
  zoom: number;
  duration: number;
  /** Desplaza al conductor hacia abajo de la pantalla para ver más calle por delante (px). */
  offsetTop: number;
}

/** Cámara detrás del conductor durante la navegación. */
export function followCamera(at: LngLat, heading: number, reduceMotion: boolean, first = false): CameraTarget {
  return {
    center: at, bearing: heading, pitch: 60, zoom: 17.2, offsetTop: 240,
    duration: duration(first ? 'startNavigation' : 'follow', reduceMotion),
  };
}
