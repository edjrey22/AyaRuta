// Configuración compartida de las pruebas de carga k6 de AyaRuta
import http from 'k6/http';
import { check } from 'k6';

export const BASE = __ENV.BASE_URL || 'http://localhost:8000';

// Pares origen-destino sobre la red vial real del AMA (intersecciones del experimento de 36 pares,
// docs/resultados/ama) más el recorrido Plaza de Armas → Ciudad Universitaria
export const OD = [
  [-13.16314, -74.22436, -13.14530, -74.22180],  // Plaza de Armas → UNSCH
  [-13.15097, -74.23429, -13.14952, -74.21623],  // n1040 → n4403
  [-13.17502, -74.21918, -13.14932, -74.20669],  // n3107 → n3879
  [-13.16696, -74.23061, -13.17112, -74.20227],  // n1760 → n3804
  [-13.17079, -74.22904, -13.18122, -74.20551],  // n1717 → n2712
  [-13.17546, -74.20075, -13.15214, -74.23286],  // n2820 → n761
  [-13.15759, -74.22954, -13.18351, -74.21480],  // n668 → n2509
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
