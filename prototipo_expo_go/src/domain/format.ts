/** Formatos en español del Perú: coma decimal y horas de 24 h. */
export const dec = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

export function minutes(s: number): string {
  const m = Math.round(s / 60);
  if (m < 1) return '< 1 min';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function distance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${dec(m / 1000)} km`;
}

export function clock(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Diferencia entre la ruta habitual y la dinámica, en palabras. */
export function savingText(usualS: number, dynS: number): string {
  const d = Math.round((usualS - dynS) / 60);
  if (d >= 1) return `${d} min menos que tu ruta habitual`;
  return 'Tu ruta habitual ya es la más rápida';
}
