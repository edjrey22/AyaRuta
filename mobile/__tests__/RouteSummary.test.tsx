import { render, screen } from '@testing-library/react-native';
import React from 'react';
import type { Route } from '../src/api/types';
import { RouteSummary } from '../src/components/RouteSummary';

const route: Route = {
  mode: 'dynamic', horizon_min: 15, origin_node: 1, destination_node: 49, path: [], edges: [],
  distance_m: 1329.6, eta_s: 720, free_flow_s: 600, delay_s: 120, tti: 1.2, saturated_pct: 12.4,
  alerts_avoided: 1, compute_ms: 9,
  comparison: { static_eta_s: 1020, dynamic_eta_s: 720, saving_pct: 29.4, static_saturated_pct: 40, dynamic_saturated_pct: 12.4 },
};

it('muestra la ETA en grande, la hora de llegada y el ahorro', async () => {
  await render(<RouteSummary route={route} now={new Date(2027, 3, 10, 7, 50)} />);
  expect(screen.getByText('12')).toBeTruthy();
  expect(screen.getByText('Llegas 08:02')).toBeTruthy();
  expect(screen.getByText('1,3 km')).toBeTruthy();
  expect(screen.getByTestId('route-saving')).toHaveTextContent('5 min menos que tu ruta habitual');
  expect(screen.getByText('12 %')).toBeTruthy();
  expect(screen.getByLabelText('Llegas en 12 minutos')).toBeTruthy();
});

it('sin comparación no muestra ahorro', async () => {
  await render(<RouteSummary route={{ ...route, comparison: null }} />);
  expect(screen.queryByTestId('route-saving')).toBeNull();
});
