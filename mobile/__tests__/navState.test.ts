// Spec 010 · T3: reductor de navegación (progreso, ETA, fuera de ruta, llegada) y cámara.
import { pointAt } from '../src/navigation3d/domain/geo';
import { followCamera } from '../src/navigation3d/domain/motion';
import {
  initialNavState, navReducer, type NavState, navView, prepareTrip, roundDistance,
} from '../src/navigation3d/domain/navState';
import { navRoute } from './navFixture';

const trip = prepareTrip(navRoute);
const now = new Date(2026, 11, 16, 17, 0);
const at = (m: number) => pointAt(trip.poly, m).point;
const go = (s: NavState, ...pts: [number, number][]) =>
  pts.reduce((acc, p) => navReducer(trip, acc, { type: 'position', at: p, now }), s);

it('empieza en vista previa y no avanza hasta iniciar', () => {
  const s0 = initialNavState(trip);
  expect(s0.phase).toBe('preview');
  expect(go(s0, at(100)).along).toBe(0);
  const s1 = navReducer(trip, s0, { type: 'start' });
  expect(s1.phase).toBe('navigating');
  expect(navReducer(trip, s1, { type: 'start' })).toBe(s1);
});

it('avanza con el GPS, redondea la distancia y recalcula lo restante', () => {
  const s = go(navReducer(trip, initialNavState(trip), { type: 'start' }), at(100), at(233));
  const v = navView(trip, s);
  expect(v.next.kind).toBe('right');
  expect(v.toNext).toBe(70); // 300 − 233 ≈ 67 → 70 m
  expect(v.then).toBeNull(); // la llegada está a 400 m (> 150 m)
  expect(v.remainingM).toBeCloseTo(trip.poly.length - 233, 0);
  expect(v.remainingS).toBeCloseTo((140 * v.remainingM) / trip.poly.length, 5);
});

it('nunca retrocede por ruido del GPS', () => {
  const s = go(navReducer(trip, initialNavState(trip), { type: 'start' }), at(200), at(180));
  expect(s.along).toBeCloseTo(200, 0);
});

it('avisa del tráfico lento por delante (v/c ≥ 0,85) y prioriza «fuera de ruta»', () => {
  const s = go(navReducer(trip, initialNavState(trip), { type: 'start' }), at(100));
  expect(navView(trip, s).notice).toEqual({ kind: 'traffic', text: 'Tráfico lento en Avenida Mariscal Cáceres', street: 'Avenida Mariscal Cáceres' });
  const lejos: [number, number] = [-74.2255, -13.158]; // ~160 m al oeste
  const una = go(s, lejos);
  expect(una.offRouteReadings).toBe(1);
  expect(navView(trip, una).notice?.kind).toBe('traffic');
  const dos = go(una, lejos);
  expect(navView(trip, dos).notice).toEqual({ kind: 'off-route', text: 'Fuera de ruta' });
  expect(go(dos, at(120)).offRouteReadings).toBe(0);
});

it('termina al llegar a menos de 25 m del destino', () => {
  const s = go(navReducer(trip, initialNavState(trip), { type: 'start' }), at(500), at(trip.poly.length - 10));
  expect(s.phase).toBe('arrived');
  expect(s.arrivedAt).toBe(now);
  expect(navView(trip, s).notice).toBeNull();
  expect(go(s, at(10))).toBe(s);
  expect(navReducer(trip, s, { type: 'reset' }).phase).toBe('preview');
});

it('redondea a 10 m bajo 1 km y a 100 m por encima', () => {
  expect(roundDistance(67)).toBe(70);
  expect(roundDistance(1234)).toBe(1200);
  expect(roundDistance(-5)).toBe(0);
});

it('la cámara sigue detrás del conductor, instantánea si se reduce el movimiento', () => {
  expect(followCamera([-74.2, -13.1], 90, false, true)).toEqual({ center: [-74.2, -13.1], bearing: 90, pitch: 60, zoom: 17.2, offsetTop: 240, duration: 1200 });
  expect(followCamera([-74.2, -13.1], 90, false).duration).toBe(1150);
  expect(followCamera([-74.2, -13.1], 90, true).duration).toBe(0);
});
