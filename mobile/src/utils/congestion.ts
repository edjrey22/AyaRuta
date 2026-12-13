import { colors } from '../theme/tokens';
import type { AlertCategory, HeatClass } from '../api/types';

/** Color de relleno por clase Gi* (solo los puntos calientes significativos se pintan intensos). */
export function heatColor(cls: HeatClass): string {
  switch (cls) {
    case 'caliente_99': return colors.heat4;
    case 'caliente_95': return colors.heat3;
    case 'caliente_90': return colors.heat2;
    case 'neutral': return colors.heat1;
    default: return colors.heat0;
  }
}

/** Nivel de servicio aproximado según v/c (relación volumen/capacidad). */
export function levelForVc(vc: number): { label: string; color: string } {
  if (vc >= 1) return { label: 'Detenido', color: colors.heat4 };
  if (vc >= 0.85) return { label: 'Saturado', color: colors.heat3 };
  if (vc >= 0.6) return { label: 'Lento', color: colors.heat2 };
  return { label: 'Fluido', color: colors.ok };
}

export const CATEGORY_LABEL: Record<AlertCategory, string> = {
  cierre: 'Cierre de vía', marcha: 'Marcha', obra: 'Obra', evento: 'Pasacalle o evento',
  accidente: 'Accidente', otro: 'Otro aviso',
};

/** Plantillas rápidas para reportar sin escribir todo el texto. */
export const QUICK_REPORTS: { category: AlertCategory; template: string }[] = [
  { category: 'cierre', template: 'Cierre total de la vía ' },
  { category: 'marcha', template: 'Marcha por la vía ' },
  { category: 'obra', template: 'Obras con un carril cerrado en ' },
  { category: 'evento', template: 'Pasacalle por ' },
  { category: 'accidente', template: 'Accidente en ' },
];

export function severityLabel(s: number): string {
  if (s >= 1) return 'Sin pase';
  if (s >= 0.7) return 'Muy lento';
  if (s >= 0.5) return 'Paso restringido';
  return 'Precaución';
}
