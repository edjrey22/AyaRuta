import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MapScreen from '../src/screens/MapScreen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const at = (h: number) => () => new Date(Date.UTC(2026, 11, 14, h + 5, 0));

async function setup(hour = 18) {
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <MapScreen options={{ offline: true, now: at(hour) }} />
    </SafeAreaProvider>,
  );
}

test('muestra el estado del tráfico de Ayacucho a la hora local', async () => {
  await setup(18);
  expect(screen.getByText('Ayacucho, 18:00')).toBeTruthy();
  expect(screen.getByText('avisos activos')).toBeTruthy();
  expect(screen.getByText('tráfico en avenidas')).toBeTruthy();
  expect(screen.getByTestId('mapa-3d')).toBeTruthy();
});

test('el pronóstico cambia la hora mostrada', async () => {
  await setup(18);
  await fireEvent.press(screen.getByTestId('horizonte-60'));
  expect(screen.getByText('Ayacucho, 19:00')).toBeTruthy();
  expect(screen.getByText('pronóstico')).toBeTruthy();
});

test('buscar un lugar de OSM calcula la ruta dinámica', async () => {
  await setup(18);
  await fireEvent.press(screen.getByTestId('buscar'));
  await fireEvent.changeText(screen.getByTestId('campo-busqueda'), 'universidad nacional');
  const item = screen.getAllByText(/Universidad Nacional/)[0];
  await fireEvent.press(item);
  expect(screen.getByText(/^Llegas \d/)).toBeTruthy();
  expect(screen.queryByText(/demora por tráfico|tramos saturados|avisos evitados/)).toBeNull();
  expect(screen.getByText(/Ahorras \d+ min|Es el camino más rápido|Evitas:/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('nueva-ruta'));
  expect(screen.getByText('¿A dónde vas?')).toBeTruthy();
});

test('una búsqueda sin resultados orienta al usuario', async () => {
  await setup(10);
  await fireEvent.press(screen.getByTestId('buscar'));
  await fireEvent.changeText(screen.getByTestId('campo-busqueda'), 'zzzz');
  expect(screen.getByText(/No encontramos ese lugar/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('cerrar-busqueda'));
  expect(screen.queryByTestId('campo-busqueda')).toBeNull();
});

test('reportar un aviso exige tipo o descripción y luego se publica', async () => {
  await setup(10);
  await fireEvent.press(screen.getByTestId('reportar'));
  await fireEvent.press(screen.getByTestId('publicar-aviso'));
  expect(screen.getByText(/Elige el tipo de aviso/)).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('texto-aviso'), 'Marcha de transportistas en Av. Independencia');
  await fireEvent.press(screen.getByTestId('publicar-aviso'));
  expect(screen.queryByTestId('texto-aviso')).toBeNull();
});

test('las capas y la vista 3D se pueden alternar', async () => {
  await setup(18);
  await fireEvent.press(screen.getByTestId('capa-semaforos'));
  expect(screen.getByTestId('capa-semaforos').props.accessibilityState.checked).toBe(false);
  expect(screen.queryByText(/Gi\*|H3/)).toBeNull();
  await fireEvent.press(screen.getByTestId('vista-3d'));
  expect(screen.getByText('3D')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('mi-ubicacion'));
});

test('la frase de la ruta es sencilla', () => {
  const { routeReason } = require('../src/screens/MapScreen');
  expect(routeReason(600, 420, null).text).toBe('Ahorras 3 min frente al camino de siempre');
  expect(routeReason(400, 400, null).text).toBe('Es el camino más rápido ahora');
  expect(routeReason(600, 420, 'Pasacalle en Jr. 28 de Julio').text).toBe('Evitas: Pasacalle en Jr. 28 de Julio');
});
