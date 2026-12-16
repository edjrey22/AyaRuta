// Spec 010 · T1: geometría de la ruta.
import { bearing, bounds, buildPolyline, distance, pointAt, project, splitAt, turnAngle } from '../src/navigation3d/domain/geo';
import { navRoute } from './navFixture';

const poly = buildPolyline(navRoute.path);

it('mide distancias con haversine (1° de latitud ≈ 111,2 km)', () => {
  expect(distance([0, 0], [0, 1])).toBeCloseTo(111_195, -1);
  expect(poly.length).toBeGreaterThan(690);
  expect(poly.length).toBeLessThan(710);
});

it('calcula rumbos y el ángulo de giro con signo', () => {
  expect(bearing([-74.224, -13.159], [-74.224, -13.15])).toBeCloseTo(0, 3);
  expect(bearing([-74.224, -13.159], [-74.22, -13.159])).toBeCloseTo(90, 0);
  expect(turnAngle(0, 90)).toBe(90);
  expect(turnAngle(350, 10)).toBe(20);
  expect(turnAngle(10, 350)).toBe(-20);
});

it('proyecta una posición desviada sobre la ruta', () => {
  const p = project(poly, [-74.2239, -13.158]); // ~11 m al este del primer tramo
  expect(p.seg).toBe(0);
  expect(p.offset).toBeGreaterThan(8);
  expect(p.offset).toBeLessThan(14);
  expect(p.along).toBeCloseTo(111, -1);
});

it('no retrocede si se pide un avance mínimo', () => {
  const p = project(poly, [-74.224, -13.159], 300);
  expect(p.along).toBeGreaterThanOrEqual(300);
});

it('ubica un punto a cierta distancia y divide la ruta en recorrido y pendiente', () => {
  const a = pointAt(poly, 400);
  expect(a.seg).toBe(2);
  expect(a.heading).toBeCloseTo(90, 0);
  const { done, rest } = splitAt(poly, 400);
  expect(done[done.length - 1]).toEqual(rest[0]);
  expect(done.length + rest.length).toBe(poly.pts.length + 2);
  expect(pointAt(poly, 99999).point).toEqual(poly.pts[poly.pts.length - 1]);
});

it('calcula la caja envolvente', () => {
  expect(bounds(poly.pts)).toEqual([[-74.224, -13.159], [-74.2203, -13.15629]]);
});
