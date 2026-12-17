import { render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { AnimatedLogo } from '../src/components/AnimatedLogo';

test('el logotipo animado se anuncia como «AyaRuta» para lectores de pantalla', async () => {
  await render(<AnimatedLogo />);
  expect(screen.getByLabelText('AyaRuta')).toBeTruthy();
});

test('con «reducir movimiento» activo el logo aparece completo sin animar', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const onDone = jest.fn();
  await render(<AnimatedLogo onDone={onDone} />);
  await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
});
