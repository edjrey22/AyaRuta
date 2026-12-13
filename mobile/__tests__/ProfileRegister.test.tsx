import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { RegisterScreen } from '../src/screens/RegisterScreen';
import { renderWithProviders } from './test-utils';

it('perfil muestra indicadores de eficiencia', async () => {
  await renderWithProviders(<ProfileScreen />, {
    me: jest.fn().mockResolvedValue({ id: 1, email: 'ana@mail.pe', full_name: 'Ana Quispe', role: 'conductor' }),
    stats: jest.fn().mockResolvedValue({ trips: 12, mean_eta_s: 420, mean_tti: 1.18, mean_saturated_pct: 8.4, mean_compute_ms: 9 }),
  });
  expect(await screen.findByText('Ana Quispe')).toBeTruthy();
  expect(await screen.findByText('1,18')).toBeTruthy();
  expect(screen.getByText('7 min')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('logout'));
});

it('registro valida y crea la cuenta', async () => {
  const register = jest.fn().mockResolvedValue({});
  const login = jest.fn().mockResolvedValue({ access_token: 't' });
  await renderWithProviders(<RegisterScreen onBack={jest.fn()} />, { register, login });
  await fireEvent.press(screen.getByTestId('reg-submit'));
  expect(screen.getByText('Escribe tu nombre.')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('reg-name'), 'Ana Quispe');
  await fireEvent.changeText(screen.getByTestId('reg-email'), 'ana@mail');
  await fireEvent.press(screen.getByTestId('reg-submit'));
  expect(screen.getByText('Ese correo no parece válido.')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('reg-email'), 'ana@mail.pe');
  await fireEvent.changeText(screen.getByTestId('reg-password'), 'Clave#2027');
  await fireEvent.press(screen.getByTestId('reg-submit'));
  await waitFor(() => expect(register).toHaveBeenCalledWith('ana@mail.pe', 'Ana Quispe', 'Clave#2027'));
  expect(login).toHaveBeenCalledWith('ana@mail.pe', 'Clave#2027');
});
