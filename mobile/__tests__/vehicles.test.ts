// Spec 011 · T2: catálogo de vehículos, mini imágenes y ETA por vehículo.
import { DRIVE_IN_FROM, vehicleDuration, VEHICLE_MOTION } from '../src/vehicles/motion';
import { DEFAULT_VEHICLE, vehicleById, vehicleEta, VEHICLES } from '../src/vehicles/vehicles';

it('ofrece los vehículos de Ayacucho, cada uno con su mini imagen SVG 3:2', () => {
  expect(VEHICLES.map((v) => v.id)).toEqual(['auto', 'mototaxi', 'moto', 'combi', 'bicicleta']);
  for (const v of VEHICLES) {
    expect(v.svg).toMatch(/^<svg [^>]*viewBox="0 0 48 32"/);
    expect(v.svg).not.toMatch(/gradient/i); // estilo plano del logo
    expect(v.label.length).toBeGreaterThan(2);
  }
  expect(DEFAULT_VEHICLE).toBe('auto');
});

it('usa colores de la paleta del Arco en las mini imágenes', () => {
  const allowed = new Set(['#14213D', '#B83A2E', '#F4F0EA', '#E2AE34', '#3F6B4A', '#3D7CB0']);
  for (const v of VEHICLES) {
    for (const hex of v.svg.match(/#[0-9A-Fa-f]{6}/g) ?? []) expect(allowed).toContain(hex.toUpperCase());
  }
});

it('vuelve al vehículo por defecto ante un valor desconocido', () => {
  expect(vehicleById('mototaxi').label).toBe('Mototaxi');
  expect(vehicleById('avion').id).toBe('auto');
  expect(vehicleById(null).id).toBe('auto');
});

it('los motorizados usan la ETA del tráfico y la bicicleta su propia velocidad', () => {
  const r = { eta_s: 150, distance_m: 1500 };
  expect(vehicleEta(vehicleById('combi'), r)).toBe(150);
  expect(vehicleEta(vehicleById('bicicleta'), r)).toBeCloseTo(360); // 1,5 km a 15 km/h
});

it('anima la elección con movimientos cortos y los anula con «Reducir movimiento»', () => {
  expect(VEHICLE_MOTION.driveIn).toBeLessThanOrEqual(400);
  expect(vehicleDuration('driveIn', false)).toBe(VEHICLE_MOTION.driveIn);
  expect(vehicleDuration('driveIn', true)).toBe(0);
  expect(vehicleDuration('loaderLap', true)).toBe(0);
  expect(Math.abs(DRIVE_IN_FROM.x)).toBeLessThanOrEqual(16);
});
