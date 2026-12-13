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
  Accuracy: { Balanced: 3 },
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
