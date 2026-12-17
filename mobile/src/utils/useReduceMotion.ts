import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** «Reducir movimiento» del sistema: con él activo, las animaciones se reemplazan por cambios instantáneos. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => alive && setReduce(!!v)).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReduce(v));
    return () => { alive = false; sub?.remove?.(); };
  }, []);
  return reduce;
}
