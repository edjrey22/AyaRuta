/** Duración legible para el conductor: "45 s", "12 min", "1 h 05 min". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** Distancia: metros por debajo de 1 km, kilómetros con coma decimal (es-PE). */
export function formatDistance(m: number): string {
  if (!Number.isFinite(m) || m < 0) return '—';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

/** Mensaje del ahorro frente a la ruta habitual (estática). */
export function savingText(staticEta: number, dynamicEta: number): string {
  const diff = staticEta - dynamicEta;
  if (diff >= 60) return `${Math.round(diff / 60)} min menos que tu ruta habitual`;
  if (diff > 0) return `${Math.round(diff)} s menos que tu ruta habitual`;
  return 'Tu ruta habitual ya es la más rápida ahora';
}

export function clockAfter(seconds: number, now: Date = new Date()): string {
  const t = new Date(now.getTime() + seconds * 1000);
  return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
}
