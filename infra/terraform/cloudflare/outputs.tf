output "endpoints" {
  value = {
    api         = "https://api.${var.domain}"
    staging_api = "https://staging-api.${var.domain}"
    cdn         = "https://cdn.${var.domain}"
    web         = "https://${var.domain}"
  }
}
