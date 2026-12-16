// Spec 010 · T2: maniobras a partir de path + edges del contrato.
import type { Route } from '../src/api/types';
import { buildPolyline } from '../src/navigation3d/domain/geo';
import { buildManeuvers, maneuverText, thenText } from '../src/navigation3d/domain/maneuvers';
import { navRoute } from './navFixture';

const man = (r: Pick<Route, 'path' | 'edges'>) => buildManeuvers(r, buildPolyline(r.path));

it('detecta el giro a la derecha y nombra la calle siguiente; termina en la llegada', () => {
  const m = man(navRoute);
  expect(m).toHaveLength(2);
  expect(m[0]).toMatchObject({ kind: 'right', street: 'Avenida Mariscal Cáceres' });
  expect(m[0].at).toBeCloseTo(300, -1);
  expect(m[1]).toMatchObject({ kind: 'arrive', street: 'tu destino' });
  expect(maneuverText(m[0])).toBe('Gira a la derecha');
  expect(maneuverText(m[1])).toBe('Llegas a tu destino');
});

it('clasifica giros leves (30°–60°) y a la izquierda', () => {
  const path = [{ lat: -13.159, lon: -74.224 }, { lat: -13.158, lon: -74.224 }, { lat: -13.157, lon: -74.2246 }, { lat: -13.1575, lon: -74.226 }];
  const edges = [{ id: 1, name: 'A', vc: 0 }, { id: 2, name: 'B', vc: 0 }, { id: 3, name: 'C', vc: 0 }];
  const m = man({ path, edges });
  expect(m.map((x) => x.kind)).toEqual(['slight-left', 'left', 'arrive']);
  expect(maneuverText(m[0])).toBe('Gira levemente a la izquierda');
  expect(thenText(m[1])).toBe('Luego, a la izquierda');
  expect(thenText(m[2])).toBe('Luego, llegas');
});

it('ignora curvas suaves dentro de la misma calle y tramos sin nombre usan «la vía»', () => {
  const path = [{ lat: -13.159, lon: -74.224 }, { lat: -13.158, lon: -74.224 }, { lat: -13.157, lon: -74.2246 }, { lat: -13.157, lon: -74.223 }];
  const edges = [{ id: 1, name: 'A', vc: 0 }, { id: 2, name: 'A', vc: 0 }, { id: 3, name: '', vc: 0 }];
  const m = man({ path, edges });
  expect(m.map((x) => x.kind)).toEqual(['right', 'arrive']);
  expect(m[0].street).toBe('la vía');
});

it('fusiona giros a menos de 15 m (nodos casi juntos)', () => {
  const path = [{ lat: -13.159, lon: -74.224 }, { lat: -13.158, lon: -74.224 }, { lat: -13.158, lon: -74.22392 }, { lat: -13.1579, lon: -74.22392 }, { lat: -13.157, lon: -74.22392 }];
  const edges = [1, 2, 3, 4].map((id) => ({ id, name: `C${id}`, vc: 0 }));
  const m = man({ path, edges });
  // derecha + izquierda en 9 m → una sola maniobra
  expect(m).toHaveLength(2);
});
