import type { CameraTarget } from '../domain/motion';
import type { LngLat } from '../domain/geo';
import type { MapPalette } from '../domain/theme';
import { paletteUpdates, routePaint } from './mapStyle';

/** Órdenes de la app al mapa del WebView. El mapa solo dibuja; las decisiones están en el dominio. */
export type MapCommand =
  | { type: 'setPalette'; background: string; route: ReturnType<typeof routePaint>; updates: [string, string, unknown][] }
  | { type: 'setRoute'; coords: LngLat[]; drawMs: number; fit: { pitch: number; bearing: number; bottom: number; durationMs: number } }
  | { type: 'setProgress'; done: LngLat[]; rest: LngLat[] }
  | { type: 'setPuck'; at: LngLat; heading: number }
  /** Mini imagen del vehículo sobre la flecha (spec 011). animate=false con «Reducir movimiento». */
  | { type: 'setVehicle'; svg: string; label: string; animate: boolean }
  | { type: 'camera'; target: CameraTarget }
  /**
   * Seguimiento continuo: el mapa interpola en cada cuadro desde lo que muestra hasta `along`
   * durante `durationMs`, de modo que la flecha, la cámara y el trazo nunca se detienen ni saltan.
   */
  | { type: 'follow'; along: number; durationMs: number; first: boolean; flyMs: number;
      camera: { pitch: number; zoom: number; offsetTop: number } }
  | { type: 'arrive'; at: LngLat; pulseMs: number };

/** Eventos del mapa hacia la app. */
export type MapEvent = { type: 'ready' } | { type: 'error'; message: string };

export function parseMapEvent(raw: string): MapEvent | null {
  try {
    const m = JSON.parse(raw) as MapEvent;
    return m && (m.type === 'ready' || m.type === 'error') ? m : null;
  } catch {
    return null;
  }
}

/** Orden para cambiar de paleta sin recrear el mapa. */
export function paletteCommand(p: MapPalette): MapCommand {
  return { type: 'setPalette', background: p.background, route: routePaint(p), updates: paletteUpdates(p) };
}
