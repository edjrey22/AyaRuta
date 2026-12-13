// Prueba de carga: tráfico esperado en hora punta (rampa a 100 usuarios concurrentes).
import { sleep } from 'k6';
import { driverSession, THRESHOLDS } from './lib/config.js';

export const options = {
  stages: [
    { duration: __ENV.RAMP || '1m', target: Number(__ENV.VUS || 100) },
    { duration: __ENV.HOLD || '3m', target: Number(__ENV.VUS || 100) },
    { duration: '30s', target: 0 },
  ],
  thresholds: THRESHOLDS,
};
export default function () { driverSession(); sleep(Math.random() * 2 + 1); }
