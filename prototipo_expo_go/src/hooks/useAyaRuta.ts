import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import bundled from '../data/ayacucho_osm.json';
import { classifyAlert } from '../domain/alerts';
import { inBbox } from '../domain/geo';
import { buildGraph, nearestNode } from '../domain/graph';
import { heatCells } from '../domain/hex';
import { buildPlaces, PLAZA_MAYOR, type Place } from '../domain/places';
import { compareRoutes, type RouteResult } from '../domain/routing';
import { attraction, computeStates } from '../domain/traffic';
import type { Alert, LngLat, OsmSnapshot } from '../domain/types';
import { fetchOsm, fetchRain, type Weather } from '../services/openData';

export type Horizon = 0 | 15 | 30 | 60;

export interface RoutePair {
  usual: RouteResult;
  dynamic: RouteResult;
}

/** Hora local de Ayacucho (UTC−5, sin horario de verano). */
export function limaHour(d = new Date()): number {
  const utc = d.getUTCHours() + d.getUTCMinutes() / 60;
  return (utc - 5 + 24) % 24;
}

/** Avisos de ejemplo sobre calles reales del centro para que el prototipo muestre su efecto. */
const DEMO_ALERTS: Alert[] = [
  { id: 'demo-1', title: 'Pasacalle en Jr. 28 de Julio', kind: 'evento', at: [-74.22761, -13.16484], severity: 0.6 },
  { id: 'demo-2', title: 'Obra en Av. Mariscal Cáceres', kind: 'obra', at: [-74.2195, -13.1615], severity: 0.5 },
];

export interface Options {
  /** Desactiva las descargas en vivo (pruebas). */
  offline?: boolean;
  now?: () => Date;
}

export function useAyaRuta(opts: Options = {}) {
  const now = opts.now ?? (() => new Date());
  const [snap, setSnap] = useState<OsmSnapshot>(bundled as unknown as OsmSnapshot);
  const [source, setSource] = useState<'incluido' | 'en vivo'>('incluido');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [horizon, setHorizon] = useState<Horizon>(0);
  const [alerts, setAlerts] = useState<Alert[]>(DEMO_ALERTS);
  const [origin, setOrigin] = useState<Place>(PLAZA_MAYOR);
  const [dest, setDest] = useState<Place | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const started = useRef(false);

  // Red vial, atracción e índice de búsqueda: se recalculan solo cuando cambia el extracto de OSM.
  const graph = useMemo(() => buildGraph(snap), [snap]);
  const attr = useMemo(() => attraction(graph, snap.pois), [graph, snap]);
  const places = useMemo(() => buildPlaces(snap), [snap]);

  const hour = (limaHour(now()) + horizon / 60) % 24;
  const rainMm = useMemo(() => {
    if (!weather) return 0;
    if (horizon === 0) return weather.rainMm;
    const h = Math.floor(hour);
    return weather.hourly.find((x) => x.hour === h)?.rainMm ?? weather.rainMm;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weather, horizon, Math.floor(hour)]);

  const states = useMemo(
    () => computeStates(graph, attr, { hour, rainMm, alerts }),
    // La hora se redondea a 5 min para no recalcular en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [graph, attr, Math.round(hour * 12), rainMm, alerts],
  );
  const cells = useMemo(() => heatCells(graph, states), [graph, states]);
  const hotCount = useMemo(() => cells.filter((c) => c.hot).length, [cells]);

  const routes: RoutePair | null = useMemo(() => {
    if (!dest) return null;
    const a = nearestNode(graph, origin.at);
    const b = nearestNode(graph, dest.at);
    if (a < 0 || b < 0 || a === b) return null;
    return compareRoutes(graph, states, a, b);
  }, [graph, states, origin, dest]);

  useEffect(() => {
    if (opts.offline || started.current) return;
    started.current = true;
    fetchRain(PLAZA_MAYOR.at)
      .then(setWeather)
      .catch(() => setWeather({ rainMm: 0, hourly: [], fuente: 'sin conexión (se asume 0 mm)' }));
    fetchOsm(snap.meta.bbox)
      .then((s) => {
        setSnap(s);
        setSource('en vivo');
      })
      .catch(() => setNotice('Sin acceso a Overpass: se usa el extracto de OpenStreetMap incluido en la app.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyMyLocation = useCallback(
    (p: LngLat | null) => {
      if (p && inBbox(p, snap.meta.bbox)) {
        setOrigin({ id: 'gps', name: 'Tu ubicación', detail: 'GPS', at: p, kind: 'otro' });
        return true;
      }
      setOrigin(PLAZA_MAYOR);
      setNotice(p ? 'Estás fuera de Ayacucho: el origen es la Plaza Mayor.' : 'Sin permiso de ubicación: el origen es la Plaza Mayor.');
      return false;
    },
    [snap.meta.bbox],
  );

  const dropPin = useCallback((p: LngLat) => {
    setDest({ id: `pin-${p.join(',')}`, name: 'Punto en el mapa', detail: `${p[1].toFixed(5)}, ${p[0].toFixed(5)}`, at: p, kind: 'otro' });
  }, []);

  const reportAlert = useCallback((text: string, at: LngLat, forcedKind?: Alert['kind']) => {
    const c = classifyAlert(text);
    const kind = forcedKind ?? c?.kind;
    if (!kind) return null;
    const severity = c?.kind === kind ? c.severity : { cierre: 1, accidente: 0.8, marcha: 0.7, evento: 0.6, obra: 0.5 }[kind];
    const a: Alert = { id: `u-${Date.now()}`, title: text.trim() || kind, kind, at, severity };
    setAlerts((prev) => [...prev, a]);
    return a;
  }, []);

  return {
    snap,
    source,
    graph,
    states,
    cells,
    hotCount,
    places,
    weather,
    rainMm,
    hour,
    horizon,
    setHorizon,
    alerts,
    reportAlert,
    origin,
    setOrigin,
    dest,
    setDest,
    dropPin,
    routes,
    applyMyLocation,
    notice,
    clearNotice: () => setNotice(null),
  };
}
