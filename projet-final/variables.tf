variable "region" {
  type    = string
  default = "us-east-1"
}

variable "student" {
  description = "Ton prénom (minuscules, sans accent ni espace, 12 caractères max)"
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9-]{1,12}$", var.student))
    error_message = "student : minuscules, chiffres et tirets uniquement, 12 caractères max."
  }
}

variable "image" {
  description = "Image du conteneur (ECR une fois poussée)"
  type        = string
  default     = "public.ecr.aws/nginx/nginx:stable"
}

variable "min_tasks" {
  type    = number
  default = 2
}

variable "max_tasks" {
  type    = number
  default = 4
}

variable "cpu_target" {
  description = "Cible de CPU moyen (%) pour l'auto-scaling"
  type        = number
  default     = 50
}

variable "alert_email" {
  description = "E-mail qui reçoit les alertes (confirmer l'abonnement SNS reçu par mail)"
  type        = string
}

locals {
  name = "codashop-${var.student}-prod"
}
