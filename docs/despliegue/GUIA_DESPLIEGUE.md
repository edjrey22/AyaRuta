# Guía de despliegue gratuito de AyaRuta

Arquitectura de producción (costo US$ 0):

```
App móvil ──HTTPS──► Cloudflare Workers (CDN, subdominio *.workers.dev)
                         │  caché de borde: /heatmap, /hotspots, /risk
                         ▼
                    Render (API FastAPI en Docker, plan free, Virginia)
                      │                    │
                      ▼                    ▼
        Supabase (PostgreSQL 15+,     Upstash (Redis, caché
        pooler en modo transacción)   distribuida y límite de tasa)
```

## 1. Cuentas (las crea el autor)
| Servicio | Qué crear | Qué anotar |
|---|---|---|
| Supabase | Proyecto `ayaruta`, región **South America (São Paulo)** | Contraseña de la BD; en *Connect*: cadena **Transaction pooler** (puerto 6543) y **Session pooler** (puerto 5432) |
| Upstash | Base Redis `ayaruta`, región **us-east-1**, TLS activo | URL `rediss://default:…@….upstash.io:6379` |
| Render | Cuenta enlazada a GitHub → *New* → *Blueprint* → repositorio `AyaRuta` (usa `render.yaml`) | URL del servicio (`https://ayaruta-api.onrender.com`) y *Deploy Hook* (Settings) |
| Cloudflare | Cuenta gratuita → *Workers & Pages* (elige tu subdominio `*.workers.dev`) | *Account ID* y un *API Token* con la plantilla **Edit Cloudflare Workers** |

## 2. Variables del servicio en Render
- `AYARUTA_DATABASE_URL` = cadena *Transaction pooler* de Supabase con el prefijo `postgresql+psycopg://`
- `AYARUTA_REDIS_URL` = URL `rediss://` de Upstash
(El resto ya viene en `render.yaml`.)

## 3. Secretos y variables del repositorio en GitHub
*Settings → Secrets and variables → Actions*

| Tipo | Nombre | Valor |
|---|---|---|
| Secret | `SUPABASE_DB_URL` | cadena *Session pooler* (`postgresql://…:5432/postgres`) para las migraciones con `psql` |
| Secret | `AYARUTA_DATABASE_URL` | la misma cadena de Render (`postgresql+psycopg://…:6543/postgres`) |
| Secret | `AYARUTA_OPERATOR_PASSWORD` | clave del usuario operador de demostración |
| Secret | `RENDER_DEPLOY_HOOK` | URL del *Deploy Hook* de Render |
| Secret | `CLOUDFLARE_API_TOKEN` | token de Workers |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | ID de la cuenta |
| Variable | `RENDER_API_URL` | `https://ayaruta-api.onrender.com` |
| Variable | `PUBLIC_API_URL` | `https://ayaruta-api.<subdominio>.workers.dev` |
| Variable | `DEPLOY_ENABLED` | `true` |

## 4. Qué hace el pipeline (`.github/workflows/cd.yml`)
1. Se dispara cuando **CI** termina en verde sobre `main`.
2. Publica la imagen en GHCR.
3. Aplica las migraciones `database/migrations/V*.sql` en Supabase (incluye RLS, V5) y carga la red vial.
4. Llama al *Deploy Hook* de Render y espera `/health/ready`.
5. Publica el Worker de Cloudflare apuntando a Render.
6. Prueba de humo: verifica `X-CDN-Cache` y corre `k6 smoke.js` contra la URL pública.

## 5. Limitaciones del plan gratuito (declaradas en el informe)
- Render free duerme el servicio tras 15 min sin tráfico; la primera petición tarda ~50 s en despertar.
  Las pruebas k6 se hacen con el servicio despierto (una petición previa de calentamiento).
- Supabase free: 500 MB y pausa tras 7 días sin actividad.
- Upstash free: 500 000 comandos al mes.
- El escenario de crecimiento (Kubernetes con HPA, CloudNativePG y dominio propio con Terraform) queda
  documentado en `infra/k8s` e `infra/terraform` (criterios 8 y 9).
