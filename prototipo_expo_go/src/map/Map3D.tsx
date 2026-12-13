import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import type { LngLat } from '../domain/types';
import { buildMapHtml } from './mapHtml';
import type { MapEvent, MapMessage } from './payloads';

export interface Map3DHandle {
  send: (m: MapMessage) => void;
}

interface Props {
  center: LngLat;
  onEvent: (e: MapEvent) => void;
}

/** Mapa 3D en un WebView: la app le envía mensajes y recibe eventos de toque y cámara. */
export const Map3D = forwardRef<Map3DHandle, Props>(function Map3D({ center, onEvent }, ref) {
  // El tipo público de WebView es un FunctionComponent; solo se usa injectJavaScript de su instancia.
  const web = useRef<{ injectJavaScript: (js: string) => void } | null>(null);
  const html = useMemo(() => buildMapHtml({ center }), [center]);

  useImperativeHandle(ref, () => ({
    send: (m) => {
      // JSON es un subconjunto de JS: se puede inyectar tal cual.
      web.current?.injectJavaScript(`window.AyaRuta&&window.AyaRuta.handle(${JSON.stringify(m)});true;`);
    },
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      onEvent(JSON.parse(e.nativeEvent.data) as MapEvent);
    } catch {
      /* mensaje ajeno al mapa */
    }
  };

  return (
    <WebView
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={web as any}
      testID="mapa-3d"
      style={StyleSheet.absoluteFill}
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
      accessibilityLabel="Mapa de Ayacucho en 3D"
    />
  );
});
