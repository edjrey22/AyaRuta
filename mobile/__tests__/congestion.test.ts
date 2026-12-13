import { colors } from '../src/theme/tokens';
import { CATEGORY_LABEL, QUICK_REPORTS, heatColor, levelForVc, severityLabel } from '../src/utils/congestion';

it('pinta más intenso cuanto más significativo es el punto caliente', () => {
  expect(heatColor('caliente_99')).toBe(colors.heat4);
  expect(heatColor('caliente_95')).toBe(colors.heat3);
  expect(heatColor('neutral')).toBe(colors.heat1);
  expect(heatColor('frio_95')).toBe(colors.heat0);
});

it.each([[0.3, 'Fluido'], [0.7, 'Lento'], [0.9, 'Saturado'], [1.2, 'Detenido']])(
  'v/c %p es %p', (vc, label) => expect(levelForVc(vc).label).toBe(label));

it('cada reporte rápido tiene etiqueta', () => {
  QUICK_REPORTS.forEach((q) => expect(CATEGORY_LABEL[q.category]).toBeTruthy());
});

it('severidad legible', () => {
  expect(severityLabel(1)).toBe('Sin pase');
  expect(severityLabel(0.5)).toBe('Paso restringido');
  expect(severityLabel(0.2)).toBe('Precaución');
});
