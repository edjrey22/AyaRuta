// Prueba de humo: 2 usuarios durante 30 s. Se ejecuta en cada despliegue (CD).
import { sleep } from 'k6';
import { driverSession, THRESHOLDS } from './lib/config.js';

export const options = { vus: 2, duration: '30s', thresholds: THRESHOLDS };
export default function () { driverSession(); sleep(1); }
