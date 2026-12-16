/**
 * CDN de AyaRuta: proxy inverso en el borde de Cloudflare delante de la API en Render.
 *
 * - Las capas públicas y costosas (/heatmap, /hotspots, /risk) se guardan en la caché del borde
 *   respetando el Cache-Control del origen (s-maxage) y se revalidan con ETag.
 * - Rutas personales (/routes, /auth, /favorites, /alerts) nunca se cachean.
 * - Cabecera X-CDN-Cache: HIT | MISS | BYPASS para verificar el comportamiento (criterio 10/11).
 */
const CACHEABLE = [/^\/api\/v1\/heatmap$/, /^\/api\/v1\/hotspots$/, /^\/api\/v1\/risk$/];

export function isCacheable(request) {
  const url = new URL(request.url);
  return request.method === 'GET' && !request.headers.has('authorization')
    && CACHEABLE.some((re) => re.test(url.pathname));
}

export function originRequest(request, origin) {
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, origin);
  const headers = new Headers(request.headers);
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', 'https');
  return new Request(target, { method: request.method, headers, body: request.body, redirect: 'manual' });
}

export default {
  async fetch(request, env, ctx) {
    const origin = env.ORIGIN;
    if (!isCacheable(request)) {
      const res = await fetch(originRequest(request, origin));
      const out = new Response(res.body, res);
      out.headers.set('X-CDN-Cache', 'BYPASS');
      return out;
    }
    const cache = caches.default;
    const key = new Request(new URL(request.url).toString(), { method: 'GET' });
    const hit = await cache.match(key);
    if (hit) {
      const out = new Response(hit.body, hit);
      out.headers.set('X-CDN-Cache', 'HIT');
      return out;
    }
    const res = await fetch(originRequest(request, origin));
    const out = new Response(res.body, res);
    out.headers.set('X-CDN-Cache', 'MISS');
    if (res.status === 200) {
      ctx.waitUntil(cache.put(key, out.clone()));
    }
    return out;
  },
};
