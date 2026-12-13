import { createElement, forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { LngLat } from '../domain/types';
import { buildMapHtml } from './mapHtml';
import type { MapEvent, MapMessage } from './payloads';
import type { Map3DHandle } from './Map3D';

interface Props {
  center: LngLat;
  onEvent: (e: MapEvent) => void;
  /** Permite usar MapLibre y un estilo locales (pruebas sin conexión). */
  htmlOverride?: string;
}

/**
 * Versión web (npx expo start --web): el mismo mapa en un iframe. El iframe no tiene
 * ReactNativeWebView, así que los eventos se leen de la cola window.__aya_out.
 */
export const Map3D = forwardRef<Map3DHandle, Props>(function Map3D({ center, onEvent, htmlOverride }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const html = useMemo(() => htmlOverride ?? buildMapHtml({ center }), [center, htmlOverride]);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useImperativeHandle(ref, () => ({
    send: (m: MapMessage) => {
      const w = frame.current?.contentWindow as (Window & { AyaRuta?: { handle: (m: MapMessage) => void } }) | null;
      w?.AyaRuta?.handle(m);
    },
  }));

  useEffect(() => {
    const id = setInterval(() => {
      const w = frame.current?.contentWindow as (Window & { __aya_out?: MapEvent[] }) | null;
      const q = w?.__aya_out;
      if (q && q.length) {
        w!.__aya_out = [];
        q.forEach((e) => handler.current(e));
      }
    }, 100);
    return () => clearInterval(id);
  }, []);

  return createElement('iframe', {
    ref: frame,
    srcDoc: html,
    title: 'Mapa de Ayacucho en 3D',
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 },
  });
});
