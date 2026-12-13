# -------------------------------------------------------------------
# Registros DNS del dominio y subdominios de AyaRuta
#   ayaruta.pe / www  -> sitio informativo (Cloudflare Pages) con enlace a las tiendas
#   api               -> API de producción (proxied: CDN + WAF + DDoS)
#   staging-api       -> API de pre-producción
#   cdn               -> activos estáticos (teselas del mapa, imágenes) servidos desde R2
#   status            -> página de estado
# -------------------------------------------------------------------
resource "cloudflare_dns_record" "apex" {
  zone_id = var.zone_id
  name    = var.domain
  type    = "CNAME"           # CNAME flattening en el ápex
  content = "ayaruta.pages.dev"
  proxied = true
  ttl     = 1                 # 1 = automático (obligatorio con proxy)
}

resource "cloudflare_dns_record" "www" {
  zone_id = var.zone_id
  name    = "www.${var.domain}"
  type    = "CNAME"
  content = var.domain
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "api" {
  zone_id = var.zone_id
  name    = "api.${var.domain}"
  type    = "A"
  content = var.ingress_ip
  proxied = true
  ttl     = 1
  comment = "API de producción detrás del CDN/WAF"
}

resource "cloudflare_dns_record" "staging_api" {
  zone_id = var.zone_id
  name    = "staging-api.${var.domain}"
  type    = "A"
  content = var.staging_ingress_ip
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "cdn" {
  zone_id = var.zone_id
  name    = "cdn.${var.domain}"
  type    = "CNAME"
  content = var.assets_bucket_host
  proxied = true
  ttl     = 1
}

resource "cloudflare_dns_record" "status" {
  zone_id = var.zone_id
  name    = "status.${var.domain}"
  type    = "CNAME"
  content = "statuspage.betteruptime.com"
  proxied = false
  ttl     = 3600
}

# Solo Let's Encrypt y la CA de Cloudflare pueden emitir certificados para el dominio
resource "cloudflare_dns_record" "caa_le" {
  zone_id = var.zone_id
  name    = var.domain
  type    = "CAA"
  ttl     = 3600
  data    = { flags = 0, tag = "issue", value = "letsencrypt.org" }
}

resource "cloudflare_dns_record" "caa_cf" {
  zone_id = var.zone_id
  name    = var.domain
  type    = "CAA"
  ttl     = 3600
  data    = { flags = 0, tag = "issue", value = "pki.goog" }
}

# El dominio no envía correo: SPF/DMARC estrictos evitan suplantación
resource "cloudflare_dns_record" "spf" {
  zone_id = var.zone_id
  name    = var.domain
  type    = "TXT"
  content = "\"v=spf1 -all\""
  ttl     = 3600
}

resource "cloudflare_dns_record" "dmarc" {
  zone_id = var.zone_id
  name    = "_dmarc.${var.domain}"
  type    = "TXT"
  content = "\"v=DMARC1; p=reject; adkim=s; aspf=s\""
  ttl     = 3600
}
