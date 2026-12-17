import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import type { LngLat } from '../domain/geo';
import type { MapPalette } from '../domain/theme';
import { buildMapHtml } from './mapHtml';
import { type MapCommand, type MapEvent, parseMapEvent } from './messages';

export interface Map3DHandle {
  send: (c: MapCommand) => void;
}

interface Props {
  center: LngLat;
  /** Paleta inicial; los cambios posteriores se envían con `paletteCommand` para no recargar el mapa. */
  palette: MapPalette;
  onEvent?: (e: MapEvent) => void;
}

/** Mapa 3D de MapLibre en un WebView (funciona en Expo Go y en compilaciones EAS). */
export const Map3D = forwardRef<Map3DHandle, Props>(function Map3D({ center, palette, onEvent }, ref) {
  const web = useRef<{ injectJavaScript: (js: string) => void } | null>(null);
  // La página se construye una sola vez: recargarla reiniciaría el mapa y las teselas.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => buildMapHtml({ center, palette }), []);

  useImperativeHandle(ref, () => ({
    send: (c) => web.current?.injectJavaScript(`window.AyaNav&&window.AyaNav.handle(${JSON.stringify(c)});true;`),
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    const ev = parseMapEvent(e.nativeEvent.data);
    if (ev) onEvent?.(ev);
  };

  return (
    <WebView
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={web as any}
      testID="mapa-3d"
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://ayaruta.pe/' }}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      overScrollMode="never"
      bounces={false}
      scrollEnabled={false}
      androidLayerType="hardware"
      accessibilityLabel="Mapa 3D de la ruta"
    />
  );
});
