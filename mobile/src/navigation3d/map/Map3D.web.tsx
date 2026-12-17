import { createElement, forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import type { LngLat } from '../domain/geo';
import type { MapPalette } from '../domain/theme';
import { buildMapHtml } from './mapHtml';
import type { Map3DHandle } from './Map3D';
import type { MapCommand, MapEvent } from './messages';

interface Props {
  center: LngLat;
  palette: MapPalette;
  onEvent?: (e: MapEvent) => void;
}

type MapWindow = Window & { AyaNav?: { handle: (c: MapCommand) => void }; __out?: MapEvent[] };

/**
 * Versión web (`npx expo start --web`): la misma página en un iframe. Sin ReactNativeWebView,
 * la página deja sus eventos en `window.__out` y aquí se leen cada 100 ms.
 * `globalThis.__ayaMapHtml` permite inyectar una página propia en demostraciones sin conexión.
 */
export const Map3D = forwardRef<Map3DHandle, Props>(function Map3D({ center, palette, onEvent }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => (globalThis as { __ayaMapHtml?: string }).__ayaMapHtml ?? buildMapHtml({ center, palette }), []);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useImperativeHandle(ref, () => ({
    send: (c) => (frame.current?.contentWindow as MapWindow | null)?.AyaNav?.handle(c),
  }));

  useEffect(() => {
    const id = setInterval(() => {
      const w = frame.current?.contentWindow as MapWindow | null;
      const q = w?.__out;
      if (q && q.length) {
        w!.__out = [];
        q.forEach((e) => handler.current?.(e));
      }
    }, 100);
    return () => clearInterval(id);
  }, []);

  return createElement('iframe', {
    ref: frame,
    srcDoc: html,
    title: 'Mapa 3D de la ruta',
    'data-testid': 'mapa-3d',
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, background: palette.background },
  });
});
