// Prueba de estrés: busca el punto de quiebre subiendo hasta 400 usuarios.
import { sleep } from 'k6';
import { driverSession } from './lib/config.js';

export const options = {
  stages: [
    { duration: '1m', target: 100 }, { duration: '2m', target: 200 },
    { duration: '2m', target: 300 }, { duration: '2m', target: 400 }, { duration: '1m', target: 0 },
  ],
  thresholds: { http_req_failed: ['rate<0.05'], http_req_duration: ['p(99)<3000'] },
};
export default function () { driverSession(); sleep(1); }
