/** Movimiento del selector de vehículo (spec 011), en milisegundos. Con «Reducir movimiento» todo es 0. */
export const VEHICLE_MOTION = {
  /** El vehículo elegido entra «rodando» desde la izquierda y se asienta con un leve rebote. */
  driveIn: 320,
  /** Medio cruce de la pista mientras se calcula la ruta (el cruce completo dura 2×). */
  loaderLap: 1100,
} as const;

/** Distancia de la entrada (px) y escala inicial del rebote. */
export const DRIVE_IN_FROM = { x: -14, scale: 0.82 } as const;

export function vehicleDuration(key: keyof typeof VEHICLE_MOTION, reduceMotion: boolean): number {
  return reduceMotion ? 0 : VEHICLE_MOTION[key];
}
