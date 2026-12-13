# Criterio 10 · Configuración de dominio / subdominio DNS y CDN

Infraestructura como código con **Terraform + proveedor Cloudflare v5**: `infra/terraform/cloudflare/`.
El dominio de ejemplo es `ayaruta.pe`; para usar otro basta cambiar la variable `domain`.

## Registros DNS
| Nombre | Tipo | Destino | Proxy CDN | Propósito |
|---|---|---|---|---|
| `ayaruta.pe` | CNAME (aplanado) | `ayaruta.pages.dev` | Sí | Sitio informativo con enlaces a las tiendas |
| `www` | CNAME | `ayaruta.pe` | Sí | Alias |
| `api` | A | IP del balanceador de producción | Sí | API de producción |
| `staging-api` | A | IP del balanceador de staging | Sí | Pre-producción |
| `cdn` | CNAME | bucket R2/S3 de activos | Sí | Teselas, íconos, imágenes |
| `status` | CNAME | proveedor de status page | No | Página de estado |
| `ayaruta.pe` | CAA | letsencrypt.org, pki.goog | — | Solo esas CA pueden emitir certificados |
| `ayaruta.pe` | TXT | `v=spf1 -all` | — | El dominio no envía correo |
| `_dmarc` | TXT | `p=reject` | — | Evita suplantación |

## CDN y seguridad en el borde
- **SSL Full (strict)**, TLS mínimo 1.2, HTTPS obligatorio, HTTP/3 (QUIC) y Brotli.
- **Reglas de caché** (`cdn.tf`):
  - `/api/v1/heatmap` y `/api/v1/hotspots`: se cachean respetando el `Cache-Control` del origen
    (`s-maxage=60, stale-while-revalidate=30`); la clave incluye solo `res`, `eps_m`, `min_samples`.
  - `/routes`, `/auth`, `/favorites`: **nunca** en caché (datos personales).
  - `cdn.ayaruta.pe`: 30 días en el borde, 7 en el navegador.
- **WAF / rate limiting**: máximo 10 intentos de login por minuto por IP.
- **Purga dirigida** del mapa de calor tras cada despliegue (`cd.yml`).
- El origen añade `ETag`; el CDN y la app reciben `304 Not Modified` cuando nada cambió.

## Certificados en el origen
`cert-manager` + Let's Encrypt emiten el certificado de `api.ayaruta.pe` en el Ingress
(`infra/k8s/base/ingress.yaml`), lo que permite el modo *Full (strict)*.

## Pasos para activarlo
```bash
cd infra/terraform/cloudflare
cp terraform.tfvars.example terraform.tfvars   # zone_id, IP del balanceador
export TF_VAR_cloudflare_api_token=...          # token con Zone:DNS:Edit y Cache Rules:Edit
terraform init && terraform plan && terraform apply
dig +short api.ayaruta.pe                        # debe devolver IP de Cloudflare
curl -sI https://api.ayaruta.pe/api/v1/heatmap | grep -i cf-cache-status
```
Requisito previo: registrar el dominio (para `.pe`, en un registrador acreditado por NIC.pe) y
apuntar sus servidores de nombres a los que asigna Cloudflare.
