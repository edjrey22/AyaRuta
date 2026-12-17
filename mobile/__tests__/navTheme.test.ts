// Spec 010 · T4: tema automático día/noche y reducir movimiento.
import { duration, MOTION } from '../src/navigation3d/domain/motion';
import { DAY, isNight, NIGHT, nextThemeMode, resolvePalette } from '../src/navigation3d/domain/theme';

const at = (h: number, m = 0) => new Date(2026, 11, 16, h, m);

it('usa el tema noche de 18:00 a 05:59 en modo automático', () => {
  expect(isNight(at(17, 59))).toBe(false);
  expect(isNight(at(18))).toBe(true);
  expect(isNight(at(5, 59))).toBe(true);
  expect(isNight(at(6))).toBe(false);
  expect(resolvePalette('auto', at(12))).toBe(DAY);
  expect(resolvePalette('auto', at(21))).toBe(NIGHT);
});

it('respeta el tema elegido a mano y lo rota auto → día → noche → auto', () => {
  expect(resolvePalette('day', at(21))).toBe(DAY);
  expect(resolvePalette('night', at(12))).toBe(NIGHT);
  expect(nextThemeMode('auto')).toBe('day');
  expect(nextThemeMode('day')).toBe('night');
  expect(nextThemeMode('night')).toBe('auto');
});

it('aplica las duraciones de la spec y las anula con reducir movimiento', () => {
  expect(MOTION).toEqual({ routeDraw: 900, startNavigation: 1200, follow: 1150, cardSwap: 250, arrive: 600 });
  expect(duration('routeDraw', false)).toBe(900);
  expect(duration('routeDraw', true)).toBe(0);
});

it('la ruta conserva el resalte: es el color con más croma y se distingue del destino y del suelo', () => {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // croma (máx − mín): cuánto color tiene, sin inflar los tonos casi negros
  const sat = (h: string) => { const c = rgb(h); return Math.max(...c) - Math.min(...c); };
  for (const p of [DAY, NIGHT]) {
    for (const other of [p.background, p.road, p.building, p.routeDone]) expect(sat(p.route)).toBeGreaterThan(sat(other) + 0.3);
    expect(p.route).not.toBe(p.destination);
  }
  expect(DAY.destination).toBe('#B83A2E'); // rojo del Arco del Triunfo
});

it('el texto blanco de las tarjetas cumple contraste AA (≥ 4,5:1) sobre el color de acento', () => {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const p of [DAY, NIGHT]) {
    expect(ratio('#FFFFFF', p.accent)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.ink, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.inkSoft, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.warn, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.ok, p.card)).toBeGreaterThanOrEqual(4.5);
  }
});
