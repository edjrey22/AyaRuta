// Configuración compartida de las pruebas de carga k6 de AyaRuta
import http from 'k6/http';
import { check } from 'k6';

export const BASE = __ENV.BASE_URL || 'http://localhost:8000';

// Pares origen-destino dentro del centro histórico de Ayacucho (malla de demostración)
export const OD = [
  [-13.16014, -74.22742, -13.16614, -74.2213],
  [-13.16614, -74.22742, -13.16014, -74.2213],
  [-13.16314, -74.22742, -13.16314, -74.2213],
  [-13.16014, -74.22436, -13.16614, -74.22436],
  [-13.16114, -74.2264, -13.16514, -74.22232],
];

// Umbrales = requisitos no funcionales RNF-01/RNF-02 (ver docs/01_problema_requerimientos)
export const THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
  'http_req_duration{endpoint:route}': ['p(95)<800'],
  'http_req_duration{endpoint:heatmap}': ['p(95)<300'],
  checks: ['rate>0.99'],
};

export function driverSession() {
  const od = OD[Math.floor(Math.random() * OD.length)];
  const q = `origin_lat=${od[0]}&origin_lon=${od[1]}&dest_lat=${od[2]}&dest_lon=${od[3]}`;
  const hm = http.get(`${BASE}/api/v1/heatmap`, { tags: { endpoint: 'heatmap' } });
  check(hm, { 'heatmap 200': (r) => r.status === 200 });
  const rt = http.get(`${BASE}/api/v1/routes?${q}&mode=dynamic`, { tags: { endpoint: 'route' } });
  check(rt, {
    'ruta 200': (r) => r.status === 200,
    'ruta dinámica <= estática': (r) => {
      const c = r.json('comparison');
      return !c || c.dynamic_eta_s <= c.static_eta_s;
    },
  });
  const al = http.get(`${BASE}/api/v1/alerts?status=activa&limit=20`, { tags: { endpoint: 'alerts' } });
  check(al, { 'alertas 200': (r) => r.status === 200 });
}
