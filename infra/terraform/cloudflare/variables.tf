variable "cloudflare_api_token" {
  type      = string
  sensitive = true
}
variable "zone_id" {
  type        = string
  description = "ID de la zona ayaruta.pe en Cloudflare"
}
variable "domain" {
  type    = string
  default = "ayaruta.pe"
}
variable "ingress_ip" {
  type        = string
  description = "IP pública del balanceador (Ingress NGINX) del clúster de producción"
}
variable "staging_ingress_ip" {
  type = string
}
variable "assets_bucket_host" {
  type        = string
  description = "Host del bucket R2/S3 con activos estáticos (teselas, íconos, sitio web)"
  default     = "ayaruta-assets.r2.dev"
}
