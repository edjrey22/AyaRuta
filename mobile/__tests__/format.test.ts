import { clockAfter, formatDistance, formatDuration, savingText } from '../src/utils/format';

describe('formatDuration', () => {
  it.each([[45, '45 s'], [60, '1 min'], [749, '12 min'], [3900, '1 h 05 min'], [-1, '—'], [Infinity, '—']])(
    '%p s -> %p', (s, out) => expect(formatDuration(s as number)).toBe(out));
});

describe('formatDistance', () => {
  it('usa metros bajo 1 km y coma decimal en km', () => {
    expect(formatDistance(850.4)).toBe('850 m');
    expect(formatDistance(1329.6)).toBe('1,3 km');
    expect(formatDistance(NaN)).toBe('—');
  });
});

describe('savingText', () => {
  it('expresa el ahorro en minutos o segundos', () => {
    expect(savingText(600, 420)).toBe('3 min menos que tu ruta habitual');
    expect(savingText(100, 70)).toBe('30 s menos que tu ruta habitual');
    expect(savingText(100, 100)).toBe('Tu ruta habitual ya es la más rápida ahora');
  });
});

it('clockAfter suma la ETA a la hora actual', () => {
  expect(clockAfter(15 * 60, new Date(2027, 3, 10, 7, 50))).toBe('08:05');
});
