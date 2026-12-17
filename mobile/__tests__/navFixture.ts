import type { Route } from '../src/api/types';

/** Ruta en «L» en el centro de Ayacucho: 300 m al norte, giro a la derecha y 400 m al este. */
export const navRoute: Route = {
  mode: 'dynamic', horizon_min: 15, origin_node: 1, destination_node: 5,
  path: [
    { lat: -13.159, lon: -74.224 },
    { lat: -13.1576, lon: -74.224 },
    { lat: -13.15629, lon: -74.224 },
    { lat: -13.15629, lon: -74.22215 },
    { lat: -13.15629, lon: -74.2203 },
  ],
  edges: [
    { id: 10, name: 'Jirón Asamblea', vc: 0.4 },
    { id: 11, name: 'Jirón Asamblea', vc: 0.5 },
    { id: 12, name: 'Avenida Mariscal Cáceres', vc: 0.6 },
    { id: 13, name: 'Avenida Mariscal Cáceres', vc: 0.92 },
  ],
  distance_m: 700, eta_s: 140, free_flow_s: 110, delay_s: 30, tti: 1.27, saturated_pct: 28,
  alerts_avoided: 0, compute_ms: 8,
  comparison: { static_eta_s: 200, dynamic_eta_s: 140, saving_pct: 30, static_saturated_pct: 50, dynamic_saturated_pct: 28 },
};

it('ruta de prueba para la navegación 3D', () => expect(navRoute.path).toHaveLength(5));
