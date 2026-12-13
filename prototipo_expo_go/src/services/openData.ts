import type { LngLat, OsmSnapshot, Poi, PoiKind, Road, RoadClass } from '../domain/types';

/**
 * Servicios de datos abiertos definidos en la Tabla 4 de la tesis:
 *  - OpenStreetMap (Overpass API): red vial, semáforos (highway=traffic_signals) y lugares de interés.
 *  - Open-Meteo: lluvia por hora (CC BY 4.0).
 * Si no hay conexión se usa el extracto de OSM incluido en la app.
 */

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

const CLS: Record<string, RoadClass> = {
  trunk: 'primary',
  primary: 'primary',
  secondary: 'secondary',
  tertiary: 'tertiary',
  residential: 'residential',
  unclassified: 'unclassified',
  living_street: 'living_street',
  service: 'service',
  pedestrian: 'pedestrian',
};

export function overpassQuery(bbox: [number, number, number, number]): string {
  const b = `${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]}`;
  return `[out:json][timeout:60];
(
  way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$"](${b});
  node["highway"="traffic_signals"](${b});
  nwr["amenity"~"^(marketplace|university|college|school|hospital|clinic|bus_station)$"]["name"](${b});
);
out tags geom center;`;
}

function poiKind(tags: Record<string, string>): PoiKind {
  switch (tags.amenity) {
    case 'marketplace':
      return 'mercado';
    case 'university':
    case 'college':
      return 'universidad';
    case 'school':
      return 'colegio';
    case 'hospital':
    case 'clinic':
      return 'salud';
    case 'bus_station':
      return 'terminal';
    default:
      return 'otro';
  }
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}

/** Convierte la respuesta de Overpass al formato interno del prototipo. */
export function parseOverpass(json: { elements: OverpassElement[] }, bbox: [number, number, number, number]): OsmSnapshot {
  const roads: Road[] = [];
  const signals: LngLat[] = [];
  const pois: Poi[] = [];
  for (const el of json.elements) {
    const t = el.tags ?? {};
    if (el.type === 'way' && t.highway && CLS[t.highway] && el.geometry) {
      const ms = parseInt(t.maxspeed ?? '', 10);
      roads.push({
        id: `w${el.id}`,
        name: t.name ?? null,
        cls: CLS[t.highway],
        maxspeed: Number.isFinite(ms) ? ms : null,
        oneway: t.oneway === 'yes' || t.oneway === '1',
        coords: el.geometry.map((p) => [+p.lon.toFixed(6), +p.lat.toFixed(6)] as LngLat),
      });
    } else if (el.type === 'node' && t.highway === 'traffic_signals' && el.lat !== undefined && el.lon !== undefined) {
      signals.push([el.lon, el.lat]);
    }
    if (t.amenity && t.name) {
      const c = el.center ?? (el.lat !== undefined ? { lat: el.lat, lon: el.lon! } : undefined);
      if (c) pois.push({ name: t.name, kind: poiKind(t), at: [c.lon, c.lat] });
    }
  }
  return {
    meta: {
      fuente: 'OpenStreetMap (Overpass API, en vivo)',
      licencia: 'ODbL 1.0 © colaboradores de OpenStreetMap',
      fecha: new Date().toISOString().slice(0, 10),
      bbox,
    },
    roads,
    signals,
    pois,
  };
}

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

export async function fetchOsm(bbox: [number, number, number, number], timeoutMs = 25000): Promise<OsmSnapshot> {
  const res = await fetchWithTimeout(
    OVERPASS_URL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(overpassQuery(bbox))}`,
    },
    timeoutMs,
  );
  if (!res.ok) throw new Error(`Overpass respondió ${res.status}`);
  const snap = parseOverpass(await res.json(), bbox);
  if (snap.roads.length < 100) throw new Error('Overpass devolvió una red incompleta');
  return snap;
}

export interface Weather {
  rainMm: number;
  hourly: { hour: number; rainMm: number }[];
  fuente: string;
}

/** Lluvia actual y de las próximas horas en Ayacucho (zona horaria America/Lima). */
export async function fetchRain(at: LngLat, timeoutMs = 10000): Promise<Weather> {
  const url = `${OPEN_METEO_URL}?latitude=${at[1]}&longitude=${at[0]}&current=precipitation&hourly=precipitation&forecast_hours=3&timezone=America%2FLima`;
  const res = await fetchWithTimeout(url, {}, timeoutMs);
  if (!res.ok) throw new Error(`Open-Meteo respondió ${res.status}`);
  const j = await res.json();
  const hourly = (j.hourly?.time ?? []).map((t: string, i: number) => ({
    hour: parseInt(t.slice(11, 13), 10),
    rainMm: j.hourly.precipitation[i] ?? 0,
  }));
  return { rainMm: j.current?.precipitation ?? 0, hourly, fuente: 'Open-Meteo (CC BY 4.0)' };
}
