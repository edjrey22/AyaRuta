import { ApiClient, ApiError, humanMessage } from '../src/api/client';

const res = (status: number, body: unknown = {}) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

describe('ApiClient', () => {
  it('envía el token Bearer y arma la consulta de ruta', async () => {
    const f = jest.fn(async () => res(200, { eta_s: 100 }));
    const api = new ApiClient('https://api.test', () => 'tok', f as unknown as typeof fetch);
    await api.route({ lat: -13.1, lon: -74.2 }, { lat: -13.2, lon: -74.3 });
    const [url, init] = (f.mock.calls[0] as unknown as [string, RequestInit]);
    expect(url).toBe('https://api.test/api/v1/routes?origin_lat=-13.1&origin_lon=-74.2&dest_lat=-13.2&dest_lon=-74.3&mode=dynamic');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('reintenta un GET ante error 503 y luego tiene éxito', async () => {
    const f = jest.fn().mockResolvedValueOnce(res(503)).mockResolvedValueOnce(res(200, { cells: [] }));
    const api = new ApiClient('x', () => null, f as unknown as typeof fetch);
    await expect(api.heatmap()).resolves.toEqual({ cells: [] });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('no reintenta un POST ni errores 4xx', async () => {
    const f = jest.fn(async () => res(401, { detail: 'x' }));
    const api = new ApiClient('x', () => null, f as unknown as typeof fetch);
    await expect(api.login('a@b.pe', '12345678')).rejects.toEqual(
      new ApiError(401, 'Tu correo o contraseña no coinciden. Vuelve a intentarlo.'));
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('traduce la caída de red a un mensaje para el usuario', async () => {
    const f = jest.fn(async () => { throw new TypeError('Network request failed'); });
    const api = new ApiClient('x', () => null, f as unknown as typeof fetch, 0);
    await expect(api.alerts()).rejects.toMatchObject({ status: 0, message: expect.stringContaining('Sin conexión') });
  });

  it('204 devuelve undefined', async () => {
    const api = new ApiClient('x', () => null, (async () => res(204)) as unknown as typeof fetch);
    await expect(api.request('/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});

it('humanMessage', () => {
  expect(humanMessage(409)).toMatch(/ya tiene una cuenta/);
  expect(humanMessage(429)).toMatch(/Espera un minuto/);
  expect(humanMessage(500)).toMatch(/no responde/);
  expect(humanMessage(422, 'No existe ruta')).toBe('No existe ruta');
});
