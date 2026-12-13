terraform {
  required_version = ">= 1.6"
  required_providers {
    cloudflare = { source = "cloudflare/cloudflare", version = "~> 5.0" }
  }
  # Estado remoto (p. ej. Terraform Cloud o bucket R2/S3)
  backend "s3" {
    bucket = "ayaruta-tfstate"
    key    = "cloudflare/terraform.tfstate"
    region = "auto"
  }
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token   # token con permisos Zone:DNS:Edit y Zone:Cache Rules:Edit
}
