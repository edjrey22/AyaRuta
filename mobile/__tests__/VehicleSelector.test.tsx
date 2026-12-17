// Spec 011 · T4: selector animado y espera con el vehículo en movimiento.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { VehicleLoader } from '../src/vehicles/VehicleLoader';
import { VehicleSelector } from '../src/vehicles/VehicleSelector';

afterEach(() => {
  jest.restoreAllMocks();
  // El mock de React Native ya es un jest.fn: se deja otra vez en «sin reducir movimiento».
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

it('anima solo el vehículo que se elige, no al abrir la pantalla', async () => {
  const timing = jest.spyOn(Animated, 'timing');
  const onChange = jest.fn();
  const { rerender } = await render(<VehicleSelector value="auto" onChange={onChange} />);
  await act(async () => {});
  expect(timing).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('vehicle-combi'));
  expect(onChange).toHaveBeenCalledWith('combi');
  await rerender(<VehicleSelector value="combi" onChange={onChange} />);
  expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 0, duration: 320 }));
});

it('con «Reducir movimiento» cambia la selección sin animar', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const timing = jest.spyOn(Animated, 'timing');
  const { rerender } = await render(<VehicleSelector value="auto" onChange={() => undefined} />);
  await act(async () => {});
  await rerender(<VehicleSelector value="moto" onChange={() => undefined} />);
  expect(timing).not.toHaveBeenCalled();
  expect(screen.getByTestId('vehicle-moto').props.accessibilityState).toMatchObject({ selected: true });
});

it('mientras calcula la ruta, el vehículo elegido recorre la pista', async () => {
  const loop = jest.spyOn(Animated, 'loop');
  await render(<VehicleLoader vehicle="mototaxi" text="Calculando la ruta…" />);
  await act(async () => {});
  await fireEvent(screen.getByTestId('vehicle-track'), 'layout', { nativeEvent: { layout: { width: 300 } } });
  expect(screen.getByLabelText('Calculando la ruta…')).toBeTruthy();
  expect(screen.getByTestId('vehicle-icon-mototaxi', { includeHiddenElements: true })).toBeTruthy();
  expect(loop).toHaveBeenCalled();
});
