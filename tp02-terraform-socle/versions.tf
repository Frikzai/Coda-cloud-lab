terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region

  # Every created object carries these tags: required for the FinOps lab (day 5)
  default_tags {
    tags = {
      Project = "codashop"
      Owner   = var.student
      TP      = "tp02"
      Env     = "lab"
    }
  }
}
