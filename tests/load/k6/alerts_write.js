// Carga de escritura: conductores autenticados reportan avisos (invalida caché del mapa de calor).
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE } from './lib/config.js';

export const options = { vus: 20, duration: '1m', thresholds: { http_req_failed: ['rate<0.01'] } };

export function setup() {
  const email = `k6-${Date.now()}@ayaruta.pe`;
  const body = JSON.stringify({ email, full_name: 'Carga k6', password: 'K6#Ayacucho2027' });
  const p = { headers: { 'Content-Type': 'application/json' } };
  http.post(`${BASE}/api/v1/auth/register`, body, p);
  const r = http.post(`${BASE}/api/v1/auth/login`, JSON.stringify({ email, password: 'K6#Ayacucho2027' }), p);
  return { token: r.json('access_token') };
}

const TEXTOS = [
  'Cierre parcial de un carril en la Av. Mariscal Cáceres por obras',
  'Marcha de transportistas por la Av. Independencia desde las 9 am hasta las 12 pm',
  'Pasacalle por el Jr. 28 de Julio desde las 4 pm hasta las 7 pm',
];

export default function (data) {
  const p = { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.token}` } };
  const text = TEXTOS[Math.floor(Math.random() * TEXTOS.length)];
  const r = http.post(`${BASE}/api/v1/alerts`, JSON.stringify({ text }), p);
  check(r, { 'aviso 201': (x) => x.status === 201 });
  sleep(2);
}
