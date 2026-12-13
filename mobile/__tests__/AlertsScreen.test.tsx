import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import type { Alert } from '../src/api/types';
import { AlertsScreen } from '../src/screens/AlertsScreen';
import { renderWithProviders } from './test-utils';

const base: Alert = {
  id: 1, raw_text: 'Cierre total del Jr. Lima', category: 'cierre', severity: 1, status: 'activa',
  location_text: 'Jr. Lima', edge_id: 10, lat: null, lon: null, starts_at: '2027-04-10T08:00:00Z',
  ends_at: null, confidence: 0.9, source: 'reglas',
};

it('lista avisos y muestra estado vacío', async () => {
  await renderWithProviders(<AlertsScreen />, { alerts: jest.fn().mockResolvedValue([]) });
  expect(await screen.findByText('Sin avisos por ahora')).toBeTruthy();
});

it('reporta un aviso con plantilla rápida y confirma la publicación', async () => {
  const reportAlert = jest.fn().mockResolvedValue({ ...base, id: 2, location_text: 'Jr. 28 de Julio', category: 'evento' });
  await renderWithProviders(<AlertsScreen />, { alerts: jest.fn().mockResolvedValue([base]), reportAlert });
  expect(await screen.findByText('Cierre de vía en Jr. Lima')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('quick-evento'));
  await fireEvent.changeText(screen.getByTestId('alert-text'), 'Pasacalle por el Jr. 28 de Julio');
  await fireEvent.press(screen.getByTestId('alert-submit'));
  await waitFor(() => expect(reportAlert).toHaveBeenCalledWith('Pasacalle por el Jr. 28 de Julio', undefined, undefined));
  expect(await screen.findByTestId('alert-feedback')).toHaveTextContent(/Aviso publicado: pasacalle o evento en Jr. 28 de Julio/);
});

it('avisos de baja confianza quedan en revisión', async () => {
  const reportAlert = jest.fn().mockResolvedValue({ ...base, status: 'pendiente' });
  await renderWithProviders(<AlertsScreen />, { alerts: jest.fn().mockResolvedValue([]), reportAlert });
  await fireEvent.changeText(await screen.findByTestId('alert-text'), 'algo raro pasa por aquí');
  await fireEvent.press(screen.getByTestId('alert-submit'));
  expect(await screen.findByTestId('alert-feedback')).toHaveTextContent(/lo revisará/);
});
