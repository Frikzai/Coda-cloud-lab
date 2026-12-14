# -----------------------------------------------------------------------------
# TP5 - "Legacy App" security audit: DELIBERATELY MISCONFIGURED infrastructure
# /!\ Do not read this file before the audit! Audit the account like a
#     real auditor, using the console and the CLI. The trainer has the solutions.
# /!\ Never reuse this code outside a disposable lab account.
# -----------------------------------------------------------------------------

terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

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

provider "aws" {
  region = var.region
  default_tags {
    tags = {
      Project = "codashop-legacy"
      Owner   = var.student
      Env     = "lab"
    }
  }
}

data "aws_caller_identity" "me" {}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
  filter {
    name   = "default-for-az"
    values = ["true"]
  }
  # us-east-1e does not offer t3.micro
  filter {
    name   = "availability-zone"
    values = ["${var.region}a", "${var.region}b"]
  }
}

data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

locals {
  name = "codashop-legacy-${var.student}"
  seed = substr(md5("${var.student}-${data.aws_caller_identity.me.account_id}"), 0, 8)
}

# --- 1 ------------------------------------------------------------------------
# The Learner Lab denies s3:GetBucketObjectLockConfiguration, which the
# aws_s3_bucket resource always reads: the bucket is created with the AWS CLI.
resource "terraform_data" "bucket" {
  input = "${local.name}-${data.aws_caller_identity.me.account_id}"

  provisioner "local-exec" {
    command = "aws s3api create-bucket --bucket ${self.input} --region ${var.region} && aws s3api put-bucket-tagging --bucket ${self.input} --tagging 'TagSet=[{Key=Project,Value=codashop-legacy},{Key=Owner,Value=${var.student}},{Key=Env,Value=lab}]'"
  }

  provisioner "local-exec" {
    when    = destroy
    command = "../../scripts/rm-bucket.sh ${self.output}"
  }
}

resource "aws_s3_bucket_public_access_block" "legacy" {
  bucket                  = terraform_data.bucket.output
  block_public_acls       = true
  ignore_public_acls      = true
  block_public_policy     = false
  restrict_public_buckets = false
}

resource "aws_s3_bucket_policy" "legacy" {
  bucket = terraform_data.bucket.output
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "LegacyPublicRead"
      Effect    = "Allow"
      Principal = "*"
      Action    = "s3:GetObject"
      Resource  = "arn:aws:s3:::${terraform_data.bucket.output}/*"
    }]
  })
  depends_on = [aws_s3_bucket_public_access_block.legacy]
}

resource "aws_s3_object" "backup" {
  bucket  = terraform_data.bucket.output
  key     = "backups/clients-2019.csv"
  content = "id,nom,email\n1,Alice Martin,alice.martin@example.com\n2,Bruno Petit,bruno.petit@example.com\n3,Chloe Durand,chloe.durand@example.com\n"
}

# --- 2 ------------------------------------------------------------------------
resource "aws_security_group" "legacy" {
  name        = "${local.name}-sg"
  description = "legacy app"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 3306
    to_port     = 3306
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  # Students fix things by hand: Terraform must not "repair" behind them
  lifecycle {
    ignore_changes = [ingress]
  }
}

# --- 3, 4, 6 ------------------------------------------------------------------
resource "aws_instance" "legacy" {
  ami                    = data.aws_ami.al2023.id
  instance_type          = "t3.micro"
  subnet_id              = data.aws_subnets.default.ids[0]
  vpc_security_group_ids = [aws_security_group.legacy.id]
  key_name               = "vockey"

  metadata_options {
    http_tokens = "optional"
  }

  root_block_device {
    volume_size = 8
    encrypted   = false
  }

  user_data = <<-EOT
    #!/bin/bash
    # TODO supprimer avant la mise en prod (2019...)
    export DB_HOST=legacy-db.internal
    export DB_USER=admin
    export DB_PASSWORD='Legacy2019!'
    echo "legacy app started" > /var/log/legacy.log
  EOT

  tags = { Name = "${local.name}-app" }

  lifecycle {
    ignore_changes = all
  }
}

resource "aws_ebs_volume" "data" {
  availability_zone = aws_instance.legacy.availability_zone
  size              = 2
  type              = "gp3"
  encrypted         = false
  tags              = { Name = "${local.name}-data" }

  lifecycle {
    ignore_changes = all
  }
}

resource "aws_volume_attachment" "data" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.data.id
  instance_id = aws_instance.legacy.id
}

# --- 5 ------------------------------------------------------------------------
resource "aws_ssm_parameter" "db" {
  name  = "/${local.name}/db/password"
  type  = "String"
  value = "legacy-db-${local.seed}"

  lifecycle {
    ignore_changes = all
  }
}

# --- 7 ------------------------------------------------------------------------
resource "aws_cloudwatch_log_group" "legacy" {
  name = "/legacy/${local.name}"

  lifecycle {
    ignore_changes = all
  }
}

output "mission" {
  value = "Compte prêt. Lance ./check.sh ${var.student} pour l'état initial des contrôles. Bon audit !"
}
