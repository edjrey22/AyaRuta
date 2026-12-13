import type { Alert } from './types';

/**
 * Extractor de avisos por reglas (respaldo del LLM de la tesis): detecta la categoría por palabras clave
 * y fija la severidad s que penaliza la arista en el peso dinámico.
 */
const RULES: { kind: Alert['kind']; words: RegExp; severity: number; label: string }[] = [
  { kind: 'cierre', words: /(cierre|cerrad|bloque|clausur)/, severity: 1, label: 'Cierre de vía' },
  { kind: 'accidente', words: /(accident|choque|volcad|atropell)/, severity: 0.8, label: 'Accidente' },
  { kind: 'marcha', words: /(marcha|protesta|movilizaci|huelga|paro)/, severity: 0.7, label: 'Marcha' },
  { kind: 'evento', words: /(pasacalle|procesi|desfile|corso|fiesta|feria|evento)/, severity: 0.6, label: 'Pasacalle o evento' },
  { kind: 'obra', words: /(obra|trabajo|bache|zanja|asfalt)/, severity: 0.5, label: 'Obra' },
];

export const ALERT_KINDS = RULES.map((r) => ({ kind: r.kind, label: r.label, severity: r.severity }));

export function classifyAlert(text: string): { kind: Alert['kind']; severity: number; label: string } | null {
  const t = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  const r = RULES.find((x) => x.words.test(t));
  return r ? { kind: r.kind, severity: r.severity, label: r.label } : null;
}
