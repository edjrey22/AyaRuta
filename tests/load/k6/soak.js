// Prueba de resistencia: 60 usuarios durante 2 h para detectar fugas de memoria/conexiones.
import { sleep } from 'k6';
import { driverSession, THRESHOLDS } from './lib/config.js';

export const options = { vus: 60, duration: __ENV.DURATION || '2h', thresholds: THRESHOLDS };
export default function () { driverSession(); sleep(2); }
