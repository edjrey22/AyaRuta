jest.mock('expo-secure-store', () => {
  const store = {};
  return {
    getItemAsync: jest.fn(async (k) => store[k] ?? null),
    setItemAsync: jest.fn(async (k, v) => { store[k] = v; }),
    deleteItemAsync: jest.fn(async (k) => { delete store[k]; }),
  };
});
jest.mock('react-native-maps', () => {
  const { View } = require('react-native');
  const Mock = (props) => <View {...props} />;
  return { __esModule: true, default: Mock, Polygon: Mock, Polyline: Mock, Marker: Mock };
});
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: -13.16, longitude: -74.22 } })),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
  Accuracy: { Balanced: 3, BestForNavigation: 6 },
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// WebView del mapa 3D: registra lo que la app le inyecta para verificar las órdenes enviadas.
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  globalThis.__webviewInjected = [];
  const WebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ injectJavaScript: (js) => globalThis.__webviewInjected.push(js) }));
    return <View {...props} />;
  });
  return { __esModule: true, default: WebView, WebView };
});
