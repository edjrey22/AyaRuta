// Tipos derivados del contrato specs/openapi.yaml (SDD: el contrato es la fuente de verdad).
export interface LatLon { lat: number; lon: number }
export interface RouteEdge { id: number; name: string; vc: number }
export interface RouteComparison {
  static_eta_s: number; dynamic_eta_s: number; saving_pct: number;
  static_saturated_pct: number; dynamic_saturated_pct: number;
}
export type RouteMode = 'dynamic' | 'static';
export interface Route {
  mode: RouteMode; horizon_min: number; origin_node: number; destination_node: number;
  path: LatLon[]; edges: RouteEdge[]; distance_m: number; eta_s: number; free_flow_s: number;
  delay_s: number; tti: number; saturated_pct: number; alerts_avoided: number; compute_ms: number;
  comparison: RouteComparison | null;
}
export type HeatClass =
  | 'caliente_99' | 'caliente_95' | 'caliente_90' | 'neutral' | 'frio_90' | 'frio_95' | 'frio_99';
export interface HeatCell { h3: string; congestion: number; z: number; class: HeatClass; boundary: number[][] }
export interface Heatmap { resolution: number; generated_at: string; cells: HeatCell[] }
export type AlertCategory = 'cierre' | 'marcha' | 'obra' | 'evento' | 'accidente' | 'otro';
export type AlertStatus = 'pendiente' | 'activa' | 'expirada' | 'descartada';
export interface Alert {
  id: number; raw_text: string; category: AlertCategory; severity: number; status: AlertStatus;
  location_text: string; edge_id: number | null; lat: number | null; lon: number | null;
  starts_at: string; ends_at: string | null; confidence: number; source: string;
}
export interface User { id: number; email: string; full_name: string; role: 'conductor' | 'operador' | 'admin' }
export interface Favorite { id: number; label: string; lat: number; lon: number }
export interface Stats {
  trips: number; mean_eta_s: number; mean_tti: number; mean_saturated_pct: number; mean_compute_ms: number;
}
