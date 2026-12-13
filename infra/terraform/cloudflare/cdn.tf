# -------------------------------------------------------------------
# CDN: reglas de caché en el borde de Cloudflare
# -------------------------------------------------------------------
resource "cloudflare_zone_setting" "ssl" {
  zone_id    = var.zone_id
  setting_id = "ssl"
  value      = "strict"          # Full (strict): TLS válido también entre Cloudflare y el origen
}

resource "cloudflare_zone_setting" "min_tls" {
  zone_id    = var.zone_id
  setting_id = "min_tls_version"
  value      = "1.2"
}

resource "cloudflare_zone_setting" "always_https" {
  zone_id    = var.zone_id
  setting_id = "always_use_https"
  value      = "on"
}

resource "cloudflare_zone_setting" "brotli" {
  zone_id    = var.zone_id
  setting_id = "brotli"
  value      = "on"
}

resource "cloudflare_zone_setting" "http3" {
  zone_id    = var.zone_id
  setting_id = "http3"
  value      = "on"             # QUIC: mejor desempeño en redes móviles con pérdida de paquetes
}

resource "cloudflare_ruleset" "cache_rules" {
  zone_id = var.zone_id
  name    = "AyaRuta cache rules"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [
    {
      description = "Mapa de calor y puntos críticos: caché de borde 60 s (respeta s-maxage del origen)"
      expression  = "(http.host eq \"api.${var.domain}\" and starts_with(http.request.uri.path, \"/api/v1/heatmap\")) or (http.host eq \"api.${var.domain}\" and starts_with(http.request.uri.path, \"/api/v1/hotspots\"))"
      action      = "set_cache_settings"
      action_parameters = {
        cache       = true
        edge_ttl    = { mode = "respect_origin" }
        browser_ttl = { mode = "respect_origin" }
        serve_stale = { disable_stale_while_updating = false }
        cache_key = {
          cache_deception_armor = true
          custom_key = { query_string = { include = { list = ["res", "eps_m", "min_samples"] } } }
        }
      }
    },
    {
      description = "Rutas, autenticación y datos personales: nunca en caché"
      expression  = "(http.host eq \"api.${var.domain}\" and (starts_with(http.request.uri.path, \"/api/v1/routes\") or starts_with(http.request.uri.path, \"/api/v1/auth\") or starts_with(http.request.uri.path, \"/api/v1/favorites\")))"
      action      = "set_cache_settings"
      action_parameters = { cache = false }
    },
    {
      description = "Activos estáticos (teselas, íconos): 30 días en el borde, 7 en el navegador"
      expression  = "(http.host eq \"cdn.${var.domain}\")"
      action      = "set_cache_settings"
      action_parameters = {
        cache       = true
        edge_ttl    = { mode = "override_origin", default = 2592000 }
        browser_ttl = { mode = "override_origin", default = 604800 }
      }
    }
  ]
}

# WAF: limitar abuso en endpoints de autenticación
resource "cloudflare_ruleset" "rate_limit" {
  zone_id = var.zone_id
  name    = "AyaRuta rate limiting"
  kind    = "zone"
  phase   = "http_ratelimit"
  rules = [{
    description = "Máx. 10 intentos de login por minuto por IP"
    expression  = "(http.host eq \"api.${var.domain}\" and http.request.uri.path eq \"/api/v1/auth/login\")"
    action      = "block"
    ratelimit = {
      characteristics     = ["ip.src", "cf.colo.id"]
      period              = 60
      requests_per_period = 10
      mitigation_timeout  = 600
    }
  }]
}
