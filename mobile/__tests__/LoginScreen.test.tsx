import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { ApiError } from '../src/api/client';
import { LoginScreen } from '../src/screens/LoginScreen';
import { renderWithProviders } from './test-utils';

it('valida antes de llamar a la API', async () => {
  const login = jest.fn();
  await renderWithProviders(<LoginScreen onRegister={jest.fn()} />, { login });
  await fireEvent.press(await screen.findByTestId('login-submit'));
  expect(await screen.findByText(/al menos 8 caracteres/)).toBeTruthy();
  expect(login).not.toHaveBeenCalled();
});

it('muestra el mensaje de credenciales incorrectas', async () => {
  const login = jest.fn().mockRejectedValue(new ApiError(401, 'Tu correo o contraseña no coinciden. Vuelve a intentarlo.'));
  await renderWithProviders(<LoginScreen onRegister={jest.fn()} />, { login });
  await fireEvent.changeText(await screen.findByTestId('login-email'), 'ana@mail.pe');
  await fireEvent.changeText(screen.getByTestId('login-password'), 'Clave#2027');
  await fireEvent.press(screen.getByTestId('login-submit'));
  await waitFor(() => expect(login).toHaveBeenCalledWith('ana@mail.pe', 'Clave#2027'));
  expect(await screen.findByText(/no coinciden/)).toBeTruthy();
});

it('navega al registro', async () => {
  const go = jest.fn();
  await renderWithProviders(<LoginScreen onRegister={go} />, {});
  await fireEvent.press(await screen.findByTestId('go-register'));
  expect(go).toHaveBeenCalled();
});
