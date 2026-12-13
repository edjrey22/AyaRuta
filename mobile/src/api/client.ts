import { REQUEST_TIMEOUT_MS } from '../config';
import type { Alert, Favorite, Heatmap, Route, RouteMode, Stats, User } from './types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

type Fetch = typeof fetch;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Cliente HTTP de la API AyaRuta.
 * - Tiempo máximo por petición (AbortController).
 * - Reintentos con espera exponencial solo en GET idempotentes ante red caída o 5xx/429.
 * - Mensajes de error en lenguaje del usuario.
 */
export class ApiClient {
  constructor(
    private baseUrl: string,
    private getToken: () => string | null = () => null,
    private fetchFn: Fetch = fetch,
    private retries = 2,
  ) {}

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const method = (init.method ?? 'GET').toUpperCase();
    const attempts = method === 'GET' ? this.retries + 1 : 1;
    let lastErr: unknown;
    for (let i = 0; i < attempts; i++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
      try {
        const token = this.getToken();
        const res = await this.fetchFn(`${this.baseUrl}${path}`, {
          ...init,
          signal: ctrl.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.headers ?? {}),
          },
        });
        if (res.status === 204) return undefined as T;
        if (res.ok) return (await res.json()) as T;
        const retryable = res.status >= 500 || res.status === 429;
        const body = await res.json().catch(() => ({}));
        lastErr = new ApiError(res.status, humanMessage(res.status, body?.detail));
        if (!retryable) throw lastErr;
      } catch (e) {
        if (e instanceof ApiError && e.status < 500 && e.status !== 429) throw e;
        lastErr = e instanceof ApiError ? e : new ApiError(0, 'Sin conexión. Revisa tus datos móviles.');
      } finally {
        clearTimeout(timer);
      }
      if (i < attempts - 1) await sleep(300 * 2 ** i);
    }
    throw lastErr;
  }

  login(email: string, password: string) {
    return this.request<{ access_token: string }>('/api/v1/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password }),
    });
  }
  register(email: string, full_name: string, password: string) {
    return this.request<User>('/api/v1/auth/register', {
      method: 'POST', body: JSON.stringify({ email, full_name, password }),
    });
  }
  me() { return this.request<User>('/api/v1/auth/me'); }
  heatmap(res = 10) { return this.request<Heatmap>(`/api/v1/heatmap?res=${res}`); }
  route(o: { lat: number; lon: number }, d: { lat: number; lon: number }, mode: RouteMode = 'dynamic') {
    const q = `origin_lat=${o.lat}&origin_lon=${o.lon}&dest_lat=${d.lat}&dest_lon=${d.lon}&mode=${mode}`;
    return this.request<Route>(`/api/v1/routes?${q}`);
  }
  alerts(status?: string) {
    return this.request<Alert[]>(`/api/v1/alerts${status ? `?status=${status}` : ''}`);
  }
  reportAlert(text: string, lat?: number, lon?: number) {
    return this.request<Alert>('/api/v1/alerts', { method: 'POST', body: JSON.stringify({ text, lat, lon }) });
  }
  favorites() { return this.request<Favorite[]>('/api/v1/favorites'); }
  addFavorite(label: string, lat: number, lon: number) {
    return this.request<Favorite>('/api/v1/favorites', { method: 'POST', body: JSON.stringify({ label, lat, lon }) });
  }
  stats(mode: RouteMode = 'dynamic') { return this.request<Stats>(`/api/v1/stats?mode=${mode}`); }
}

export function humanMessage(status: number, detail?: unknown): string {
  if (status === 401) return 'Tu correo o contraseña no coinciden. Vuelve a intentarlo.';
  if (status === 409) return 'Ese correo ya tiene una cuenta. Inicia sesión.';
  if (status === 422) return typeof detail === 'string' ? detail : 'Revisa los datos ingresados.';
  if (status === 429) return 'Muchas solicitudes seguidas. Espera un minuto.';
  if (status >= 500) return 'El servicio no responde ahora. Reintentaremos en unos segundos.';
  return typeof detail === 'string' ? detail : 'No se pudo completar la acción.';
}
