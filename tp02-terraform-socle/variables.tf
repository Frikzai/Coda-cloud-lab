variable "region" {
  description = "Région AWS (Learner Lab : us-east-1 ou us-west-2 uniquement)"
  type        = string
  default     = "us-east-1"

  validation {
    condition     = contains(["us-east-1", "us-west-2"], var.region)
    error_message = "AWS Academy Learner Lab n'autorise que us-east-1 et us-west-2."
  }
}

variable "student" {
  description = "Ton prénom (minuscules, sans accent ni espace, 12 caractères max)"
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9-]{1,12}$", var.student))
    error_message = "student : minuscules, chiffres et tirets uniquement, 12 caractères max."
  }
}

variable "vpc_cidr" {
  description = "Plage d'adresses du VPC"
  type        = string
  default     = "10.10.0.0/16"
}

variable "instance_type" {
  description = "Type d'instance EC2 (Learner Lab : nano à large)"
  type        = string
  default     = "t3.micro"
}

variable "key_name" {
  description = "Paire de clés SSH (fournie par le Learner Lab)"
  type        = string
  default     = "vockey"
}

variable "admin_cidr" {
  description = "Ton IP publique en /32 pour autoriser SSH (curl -s ifconfig.me)"
  type        = string
}
