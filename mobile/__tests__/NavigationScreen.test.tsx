// Spec 010 · T6: pantalla de navegación 3D (vista previa → guía → llegada).
import { act, fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationScreen } from '../src/navigation3d/NavigationScreen';
import { navRoute } from './navFixture';
import { renderWithProviders } from './test-utils';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const injected = () => (globalThis as unknown as { __webviewInjected: string[] }).__webviewInjected;
const sent = () => injected().map((js) => JSON.parse(js.slice(js.indexOf('handle(') + 7, js.lastIndexOf(');true'))));
const noon = () => new Date(2026, 11, 16, 12, 0);

async function mount(extra: Partial<React.ComponentProps<typeof NavigationScreen>> = {}, api = {}) {
  const onExit = jest.fn();
  await renderWithProviders(
    <SafeAreaProvider initialMetrics={metrics}>
      <NavigationScreen route={navRoute} onExit={onExit} simulate simulationSpeed={10} now={noon} {...extra} />
    </SafeAreaProvider>, api);
  await act(async () => { fireEvent(screen.getByTestId('mapa-3d'), 'message', { nativeEvent: { data: '{"type":"ready"}' } }); });
  return onExit;
}

beforeEach(() => { injected().length = 0; jest.useFakeTimers(); });
afterEach(() => jest.useRealTimers());

it('muestra la vista previa con solo lo esencial y dibuja la ruta en 3D', async () => {
  await mount();
  expect(screen.getByTestId('nav-preview')).toBeTruthy();
  expect(screen.getByText(/2 min/)).toBeTruthy();
  expect(screen.getByText(/Llegas 12:02, 700 m/)).toBeTruthy();
  expect(screen.getByTestId('nav-fastest')).toBeTruthy();
  const route = sent().find((c) => c.type === 'setRoute');
  expect(route.coords).toHaveLength(5);
  expect(route.drawMs).toBe(900);
  expect(route.fit.pitch).toBe(55);
});

it('guía maniobra por maniobra con la simulación y termina al llegar', async () => {
  const onExit = await mount();
  await act(async () => { fireEvent.press(screen.getByTestId('start-nav')); });
  expect(screen.getByTestId('maneuver-card')).toBeTruthy();
  expect(screen.getByTestId('maneuver-text').props.children.join('')).toBe('Gira a la derecha hacia Avenida Mariscal Cáceres');
  await act(async () => { jest.advanceTimersByTime(2000); }); // 2 × 83 m
  expect(screen.getByTestId('maneuver-distance').props.children).toBe('130 m');
  expect(screen.getByTestId('notice-traffic')).toBeTruthy();
  expect(screen.getByTestId('trip-bar')).toBeTruthy();
  // Seguimiento continuo: la primera orden vuela detrás del conductor; las siguientes interpolan
  // durante algo más que el intervalo entre lecturas, así el avance nunca se detiene.
  const fol = sent().filter((c) => c.type === 'follow');
  expect(fol[0]).toMatchObject({ first: true, flyMs: 1200, along: 0, camera: { pitch: 60, zoom: 17.2, offsetTop: 240 } });
  expect(fol[1]).toMatchObject({ first: false, durationMs: 1150 });
  expect(fol[1].durationMs).toBeGreaterThan(1000); // SIM_TICK_MS
  const alongs = fol.map((c) => c.along);
  expect(alongs).toEqual([...alongs].sort((a, b) => a - b)); // nunca retrocede
  await act(async () => { jest.advanceTimersByTime(8000); });
  expect(screen.getByTestId('nav-arrived')).toBeTruthy();
  expect(screen.getByText('A las 12:00')).toBeTruthy();
  expect(sent().some((c) => c.type === 'arrive')).toBe(true);
  await act(async () => { fireEvent.press(screen.getByTestId('nav-finish')); });
  expect(onExit).toHaveBeenCalled();
});

it('cambia el tema auto → día → noche sin recargar el mapa', async () => {
  await mount();
  injected().length = 0;
  await act(async () => { fireEvent.press(screen.getByTestId('theme-toggle')); }); // día (igual que auto al mediodía)
  await act(async () => { fireEvent.press(screen.getByTestId('theme-toggle')); }); // noche
  const p = sent().filter((c) => c.type === 'setPalette');
  expect(p[p.length - 1].background).toBe('#0D1524');
  expect(screen.getByLabelText('Tema del mapa: Noche. Tocar para cambiar')).toBeTruthy();
});

it('con GPS: fuera de ruta ofrece recalcular y sigue con la nueva ruta', async () => {
  const loc = jest.requireMock('expo-location');
  let push: (p: { coords: { latitude: number; longitude: number } }) => void = () => undefined;
  const remove = jest.fn();
  loc.watchPositionAsync.mockImplementationOnce(async (_o: unknown, cb: typeof push) => { push = cb; return { remove }; });
  const api = { route: jest.fn().mockResolvedValue(navRoute) };
  const onExit = await mount({ simulate: false }, api);
  await act(async () => { fireEvent.press(screen.getByTestId('start-nav')); });
  expect(loc.watchPositionAsync).toHaveBeenCalled();
  const lejos = { coords: { latitude: -13.158, longitude: -74.2255 } };
  await act(async () => { push(lejos); push(lejos); });
  expect(screen.getByTestId('notice-off-route')).toBeTruthy();
  expect(sent().filter((c) => c.type === 'setPuck').pop().at).toEqual([-74.2255, -13.158]);
  expect(screen.queryByTestId('notice-traffic')).toBeNull(); // un solo aviso a la vez
  await act(async () => { fireEvent.press(screen.getByTestId('reroute')); });
  expect(api.route).toHaveBeenCalledWith({ lat: -13.158, lon: -74.2255 }, navRoute.path[4], 'dynamic');
  expect(screen.queryByTestId('notice-off-route')).toBeNull();
  expect(screen.getByTestId('maneuver-card')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId('nav-exit')); });
  expect(remove).toHaveBeenCalled();
  expect(onExit).toHaveBeenCalled();
});

it('vuelve al mapa desde la vista previa', async () => {
  const onExit = await mount();
  await act(async () => { fireEvent.press(screen.getByTestId('nav-close')); });
  expect(onExit).toHaveBeenCalled();
});

it('muestra el error del mapa cuando no hay conexión', async () => {
  await mount();
  await act(async () => { fireEvent(screen.getByTestId('mapa-3d'), 'message', { nativeEvent: { data: '{"type":"error","message":"Sin conexión para descargar el mapa 3D"}' } }); });
  expect(screen.getByTestId('map-error')).toBeTruthy();
});

it('muestra la mini imagen del vehículo y la pone sobre la flecha del mapa (spec 011)', async () => {
  await mount({ vehicle: 'mototaxi' });
  expect(screen.getByTestId('nav-vehicle')).toBeTruthy();
  expect(screen.getByTestId('vehicle-icon-mototaxi', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByLabelText('En mototaxi')).toBeTruthy();
  const v = sent().find((c) => c.type === 'setVehicle');
  expect(v).toMatchObject({ label: 'Mototaxi', animate: true });
  expect(v.svg).toContain('<svg');
  expect(screen.getByText(/2 min/)).toBeTruthy(); // motorizado: ETA del modelo de tráfico
});

it('en bicicleta calcula la llegada con su propia velocidad (spec 011)', async () => {
  await mount({ vehicle: 'bicicleta' });
  // 700 m a 15 km/h = 168 s → 3 min, llega 12:02:48 → 12:03 (redondeo de minutos)
  expect(screen.getByTestId('nav-eta')).toBeTruthy();
  expect(screen.getByText(/3 min/)).toBeTruthy();
});
