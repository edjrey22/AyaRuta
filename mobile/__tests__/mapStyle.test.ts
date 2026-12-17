// Spec 010 · T5: estilo MapLibre propio y página del WebView.
import { DAY, NIGHT } from '../src/navigation3d/domain/theme';
import { buildMapHtml } from '../src/navigation3d/map/mapHtml';
import { buildStyle, DEFAULT_TILES_URL, paletteUpdates, routePaint } from '../src/navigation3d/map/mapStyle';
import { paletteCommand, parseMapEvent } from '../src/navigation3d/map/messages';

it('el estilo tiene fondo, vías con nombre y edificios en 3D con la altura de OSM', () => {
  const st = buildStyle(DAY);
  expect(st.sources.osm).toEqual({ type: 'vector', url: DEFAULT_TILES_URL, attribution: '© OpenStreetMap' });
  expect(st.layers.map((l) => l.id)).toEqual(['fondo', 'vias-borde', 'vias', 'edificios-3d', 'nombres-vias']);
  expect(st.glyphs).toContain('{fontstack}/{range}.pbf');
  const b = st.layers[3] as { type: string; paint: Record<string, unknown> };
  expect(b.type).toBe('fill-extrusion');
  expect(b.paint['fill-extrusion-height']).toEqual(['coalesce', ['get', 'render_height'], 6]);
  expect(buildStyle(NIGHT, 'https://cdn.ayaruta.pe/teselas').sources.osm.url).toBe('https://cdn.ayaruta.pe/teselas');
});

it('el halo de la ruta solo se enciende de noche', () => {
  expect(routePaint(DAY).glowOpacity).toBe(0);
  expect(routePaint(NIGHT).glowOpacity).toBeGreaterThan(0);
  expect(routePaint(NIGHT).gradient).toEqual(['interpolate', ['linear'], ['line-progress'], 0, NIGHT.route, 1, NIGHT.routeEnd]);
});

it('cambia de paleta con actualizaciones de pintura, sin recrear el mapa', () => {
  const u = paletteUpdates(NIGHT);
  expect(u).toContainEqual(['fondo', 'background-color', NIGHT.background]);
  expect(u).toContainEqual(['edificios-3d', 'fill-extrusion-color', NIGHT.building]);
  expect(paletteCommand(NIGHT)).toMatchObject({ type: 'setPalette', background: NIGHT.background, updates: u });
});

it('los edificios son semitransparentes y las vías se distinguen del suelo (la calle de la ruta se ve)', () => {
  for (const p of [DAY, NIGHT]) {
    expect(p.buildingOpacity).toBeLessThanOrEqual(0.8);
    expect(p.road).not.toBe(p.building);
    expect(p.road).not.toBe(p.background);
    expect(p.roadCasing).not.toBe(p.background);
  }
  const html = buildMapHtml({ center: [-74.224, -13.159], palette: DAY, libJs: 'l.js', libCss: 'l.css' });
  // la calle de la ruta se resalta con el ancho de la vía, debajo de la línea de la ruta
  expect(html.indexOf("id:'ruta-calle'")).toBeGreaterThan(-1);
  expect(html.indexOf("id:'ruta-calle'")).toBeLessThan(html.indexOf("id:'ruta',"));
});

it('la página dibuja la ruta después de los edificios y expone el puente AyaNav', () => {
  const html = buildMapHtml({ center: [-74.224, -13.159], palette: DAY, libJs: 'lib.js', libCss: 'lib.css' });
  expect(html).toContain('<script src="lib.js"></script>');
  expect(html).toContain('window.AyaNav=');
  expect(html).toContain('"edificios-3d"');
  // las capas propias se agregan al cargar, encima del estilo base
  expect(html.indexOf("map.addLayer({id:'ruta'")).toBeGreaterThan(-1);
  expect(html).toContain('No se pudo cargar el mapa 3D (sin conexión)');
});

it('la página interpola el seguimiento cuadro a cuadro desde lo que muestra, sin retroceder', () => {
  const html = buildMapHtml({ center: [-74.224, -13.159], palette: DAY, libJs: 'l.js', libCss: 'l.css' });
  expect(html).toContain('requestAnimationFrame(frame)');
  expect(html).toContain('F.from=cur; F.to=Math.max(cur,m.along)');
  expect(html).toContain('map.jumpTo(');
});

it('interpreta solo los eventos conocidos del mapa', () => {
  expect(parseMapEvent('{"type":"ready"}')).toEqual({ type: 'ready' });
  expect(parseMapEvent('{"type":"error","message":"x"}')).toEqual({ type: 'error', message: 'x' });
  expect(parseMapEvent('{"type":"otro"}')).toBeNull();
  expect(parseMapEvent('no es json')).toBeNull();
});

it('la página del mapa pone la placa del vehículo sobre la flecha, de frente a la pantalla (spec 011)', () => {
  const html = buildMapHtml({ center: [-74.224, -13.159], palette: DAY, libJs: 'l.js', libCss: 'l.css' });
  expect(html).toContain('setVehicle:function(m)');
  expect(html).toContain("pitchAlignment:'viewport'");
  expect(html).toMatch(/@keyframes bob/); // flote suave, solo si animate=true
});
