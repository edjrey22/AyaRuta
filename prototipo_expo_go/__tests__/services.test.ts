import { classifyAlert } from '../src/domain/alerts';
import { clock, distance, minutes, savingText } from '../src/domain/format';
import { buildPlaces, searchPlaces } from '../src/domain/places';
import snapshot from '../src/data/ayacucho_osm.json';
import type { OsmSnapshot } from '../src/domain/types';
import { fetchOsm, fetchRain, overpassQuery, parseOverpass } from '../src/services/openData';
import { buildMapHtml } from '../src/map/mapHtml';
import { hexHeight, zClass } from '../src/map/payloads';

const BBOX: [number, number, number, number] = [-74.245, -13.185, -74.2, -13.14];

test('consulta Overpass con vías, semáforos y lugares', () => {
  const q = overpassQuery(BBOX);
  expect(q).toContain('highway"="traffic_signals"');
  expect(q).toContain('(-13.185,-74.245,-13.14,-74.2)');
});

test('convierte la respuesta de Overpass', () => {
  const snap = parseOverpass(
    {
      elements: [
        { type: 'way', id: 1, tags: { highway: 'primary', name: 'Av. Independencia', oneway: 'yes', maxspeed: '40' }, geometry: [{ lat: -13.16, lon: -74.22 }, { lat: -13.161, lon: -74.221 }] },
        { type: 'node', id: 2, lat: -13.16, lon: -74.22, tags: { highway: 'traffic_signals' } },
        { type: 'way', id: 3, tags: { amenity: 'marketplace', name: 'Mercado Central' }, center: { lat: -13.16, lon: -74.225 } },
        { type: 'way', id: 4, tags: { highway: 'footway' }, geometry: [] },
      ],
    },
    BBOX,
  );
  expect(snap.roads).toHaveLength(1);
  expect(snap.roads[0]).toMatchObject({ cls: 'primary', oneway: true, maxspeed: 40 });
  expect(snap.signals).toEqual([[-74.22, -13.16]]);
  expect(snap.pois[0]).toMatchObject({ name: 'Mercado Central', kind: 'mercado' });
});

test('descarga OSM y Open-Meteo con fetch', async () => {
  const roads = Array.from({ length: 120 }, (_, i) => ({ type: 'way', id: i, tags: { highway: 'residential' }, geometry: [{ lat: -13.16, lon: -74.22 }, { lat: -13.161, lon: -74.22 - i / 1e4 }] }));
  globalThis.fetch = jest.fn(async (url: string) => ({
    ok: true,
    json: async () => (String(url).includes('overpass') ? { elements: roads } : { current: { precipitation: 1.2 }, hourly: { time: ['2026-12-13T18:00'], precipitation: [2] } }),
  })) as unknown as typeof fetch;
  const s = await fetchOsm(BBOX);
  expect(s.roads).toHaveLength(120);
  const w = await fetchRain([-74.22, -13.16]);
  expect(w.rainMm).toBe(1.2);
  expect(w.hourly[0]).toEqual({ hour: 18, rainMm: 2 });
  globalThis.fetch = jest.fn(async () => ({ ok: false, status: 429 })) as unknown as typeof fetch;
  await expect(fetchOsm(BBOX)).rejects.toThrow('429');
});

test('búsqueda de lugares sin tildes', () => {
  const places = buildPlaces(snapshot as unknown as OsmSnapshot);
  expect(searchPlaces(places, 'independencia')[0].name).toMatch(/Independencia/);
  expect(searchPlaces(places, 'jiron asamblea').length).toBeGreaterThan(0);
  expect(searchPlaces(places, '')[0].name).toBe('Plaza Mayor de Ayacucho');
});

test('clasificador de avisos por reglas', () => {
  expect(classifyAlert('Cierre total del Jr. Lima')?.severity).toBe(1);
  expect(classifyAlert('Procesión por Semana Santa')?.kind).toBe('evento');
  expect(classifyAlert('hola')).toBeNull();
});

test('formatos en español', () => {
  expect(minutes(20)).toBe('< 1 min');
  expect(minutes(4000)).toBe('1 h 7 min');
  expect(distance(1530)).toBe('1,5 km');
  expect(distance(420)).toBe('420 m');
  expect(clock(18.5)).toBe('18:30');
  expect(savingText(600, 420)).toBe('3 min menos que tu ruta habitual');
});

test('página del mapa y codificación de columnas', () => {
  const html = buildMapHtml({ center: [-74.22, -13.16] });
  expect(html).toContain('maplibre-gl@');
  expect(html).toContain('fill-extrusion');
  expect(zClass(3)).toBe(4);
  expect(zClass(-1)).toBe(0);
  expect(hexHeight(1.3)).toBeGreaterThan(hexHeight(0.6));
});
