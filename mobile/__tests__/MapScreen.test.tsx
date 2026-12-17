import { fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MapScreen } from '../src/screens/MapScreen';
import { renderWithProviders } from './test-utils';

const route = {
  mode: 'dynamic', horizon_min: 15, origin_node: 1, destination_node: 49,
  path: [{ lat: -13.16, lon: -74.22 }, { lat: -13.166, lon: -74.221 }], edges: [],
  distance_m: 1329.6, eta_s: 150, free_flow_s: 120, delay_s: 30, tti: 1.25, saturated_pct: 0,
  alerts_avoided: 0, compute_ms: 9,
  comparison: { static_eta_s: 238, dynamic_eta_s: 150, saving_pct: 37, static_saturated_pct: 0, dynamic_saturated_pct: 0 },
};
const heat = { resolution: 10, generated_at: '', cells: [
  { h3: 'a', congestion: 0.9, z: 3, class: 'caliente_99', boundary: [[-13.16, -74.22], [-13.161, -74.221], [-13.162, -74.22]] },
] };
const metrics = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

it('elige origen y destino, muestra la ruta y permite comparar con la habitual', async () => {
  const api = { heatmap: jest.fn().mockResolvedValue(heat), route: jest.fn().mockResolvedValue(route) };
  await renderWithProviders(<SafeAreaProvider initialMetrics={metrics}><MapScreen /></SafeAreaProvider>, api);
  expect(screen.getByText('¿Desde dónde sales?')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('origin-caceres'));
  expect(screen.getByText('¿A dónde vas?')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('dest-castilla'));
  expect(await screen.findByTestId('route-summary')).toBeTruthy();
  expect(api.route).toHaveBeenCalledWith({ id: 'caceres', name: 'Av. Mariscal Cáceres', hint: expect.any(String), lat: -13.16014, lon: -74.22742 }, expect.objectContaining({ id: 'castilla' }), 'dynamic');
  await fireEvent.press(screen.getByTestId('toggle-usual'));
  expect(api.route).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'static');
  await fireEvent.press(screen.getByTestId('new-route'));
  expect(screen.getByText('¿Desde dónde sales?')).toBeTruthy();
});

it('usa la ubicación GPS como origen', async () => {
  const api = { heatmap: jest.fn().mockResolvedValue(heat), route: jest.fn().mockResolvedValue(route) };
  await renderWithProviders(<SafeAreaProvider initialMetrics={metrics}><MapScreen /></SafeAreaProvider>, api);
  await fireEvent.press(screen.getByTestId('origin-gps'));
  expect(await screen.findByText('¿A dónde vas?')).toBeTruthy();
});

it('abre la vista 3D por defecto al calcular la ruta y permite volver a ella (spec 010)', async () => {
  const api = { heatmap: jest.fn().mockResolvedValue(heat), route: jest.fn().mockResolvedValue(route) };
  const onStart = jest.fn();
  await renderWithProviders(<SafeAreaProvider initialMetrics={metrics}><MapScreen onStartNavigation={onStart} /></SafeAreaProvider>, api);
  await fireEvent.press(screen.getByTestId('origin-caceres'));
  await fireEvent.press(screen.getByTestId('dest-castilla'));
  await screen.findByTestId('start-3d');
  expect(onStart).toHaveBeenCalledTimes(1);
  expect(onStart).toHaveBeenCalledWith(route, 'auto');
  await fireEvent.press(screen.getByTestId('start-3d'));
  expect(onStart).toHaveBeenCalledTimes(2);
});

it('elige el tipo de vehículo, lo recuerda y lo lleva a la navegación (spec 011)', async () => {
  const SecureStore = require('expo-secure-store');
  const api = { heatmap: jest.fn().mockResolvedValue(heat), route: jest.fn().mockResolvedValue(route) };
  const onStart = jest.fn();
  await renderWithProviders(<SafeAreaProvider initialMetrics={metrics}><MapScreen onStartNavigation={onStart} /></SafeAreaProvider>, api);
  expect(screen.getByText('¿En qué vas?')).toBeTruthy();
  expect(screen.getByTestId('vehicle-auto').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByTestId('vehicle-icon-mototaxi', { includeHiddenElements: true })).toBeTruthy();
  await fireEvent.press(screen.getByTestId('vehicle-mototaxi'));
  expect(screen.getByTestId('vehicle-mototaxi').props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByTestId('vehicle-auto').props.accessibilityState).toMatchObject({ selected: false });
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('vehiculo', 'mototaxi');
  await fireEvent.press(screen.getByTestId('origin-caceres'));
  await fireEvent.press(screen.getByTestId('dest-castilla'));
  await screen.findByTestId('start-3d');
  expect(onStart).toHaveBeenLastCalledWith(route, 'mototaxi');
});

it('al volver a abrir el mapa recuerda el vehículo elegido (spec 011)', async () => {
  const SecureStore = require('expo-secure-store');
  await SecureStore.setItemAsync('vehiculo', 'bicicleta');
  const api = { heatmap: jest.fn().mockResolvedValue(heat), route: jest.fn().mockResolvedValue(route) };
  await renderWithProviders(<SafeAreaProvider initialMetrics={metrics}><MapScreen /></SafeAreaProvider>, api);
  expect((await screen.findByTestId('vehicle-bicicleta')).props.accessibilityState).toMatchObject({ selected: true });
});
