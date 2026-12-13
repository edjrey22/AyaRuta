// Prueba de picos: simula la salida de un evento masivo (p. ej. Semana Santa en Ayacucho).
import { sleep } from 'k6';
import { driverSession } from './lib/config.js';

export const options = {
  stages: [
    { duration: '30s', target: 20 }, { duration: '10s', target: 500 },
    { duration: '1m', target: 500 }, { duration: '10s', target: 20 }, { duration: '30s', target: 0 },
  ],
  thresholds: { http_req_failed: ['rate<0.05'] },
};
export default function () { driverSession(); sleep(1); }
