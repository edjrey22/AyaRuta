import type { MapPalette } from '../domain/theme';

/** Teselas vectoriales de OpenStreetMap (OpenFreeMap, esquema OpenMapTiles, ODbL 1.0). */
export const DEFAULT_TILES_URL = 'https://tiles.openfreemap.org/planet';
export const MAPLIBRE_VERSION = '5.24.1';

const MAJOR = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
const ROAD_CLASSES = [...MAJOR, 'minor', 'service', 'street', 'residential', 'unclassified', 'living_street'];

const width = (major: number, minor: number, k: number) =>
  ['interpolate', ['exponential', 2], ['zoom'], 13, ['match', ['get', 'class'], MAJOR, major, minor],
    18, ['match', ['get', 'class'], MAJOR, major * k, minor * k]];

/**
 * Estilo MapLibre propio: solo fondo, vías y edificios en 3D. Menos capas que un estilo general
 * significa menos datos y menos trabajo de GPU en el teléfono (criterio 8).
 */
export function buildStyle(p: MapPalette, tilesUrl: string = DEFAULT_TILES_URL) {
  return {
    version: 8,
    sources: { osm: { type: 'vector', url: tilesUrl, attribution: '© OpenStreetMap' } },
    layers: [
      { id: 'fondo', type: 'background', paint: { 'background-color': p.background } },
      {
        id: 'vias-borde', type: 'line', source: 'osm', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ROAD_CLASSES]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': p.roadCasing, 'line-width': width(5, 3, 7.5) },
      },
      {
        id: 'vias', type: 'line', source: 'osm', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ROAD_CLASSES]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': p.road, 'line-width': width(4, 2, 8.5) },
      },
      {
        id: 'edificios-3d', type: 'fill-extrusion', source: 'osm', 'source-layer': 'building', minzoom: 14,
        paint: {
          'fill-extrusion-color': p.building,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': p.buildingOpacity,
          'fill-extrusion-vertical-gradient': true,
        },
      },
    ],
  };
}

/** Paint de las capas propias de la ruta según la paleta (se aplica también al cambiar de tema). */
export function routePaint(p: MapPalette) {
  return {
    glowOpacity: p.routeGlow ? 0.55 : 0,
    done: p.routeDone,
    gradient: ['interpolate', ['linear'], ['line-progress'], 0, p.route, 1, p.routeEnd],
    destination: p.destination,
  };
}

/** Cambios de pintura para pasar de una paleta a otra sin recrear el mapa: [capa, propiedad, valor]. */
export function paletteUpdates(p: MapPalette): [string, string, unknown][] {
  const r = routePaint(p);
  return [
    ['fondo', 'background-color', p.background],
    ['vias-borde', 'line-color', p.roadCasing],
    ['vias', 'line-color', p.road],
    ['edificios-3d', 'fill-extrusion-color', p.building],
    ['edificios-3d', 'fill-extrusion-opacity', p.buildingOpacity],
    ['ruta-halo', 'line-color', p.route],
    ['ruta-halo', 'line-opacity', r.glowOpacity],
    ['ruta-hecha', 'line-color', r.done],
    ['ruta', 'line-gradient', r.gradient],
    ['destino', 'circle-color', r.destination],
  ];
}
