# -----------------------------------------------------------------------------
# TP4 - Identities, permissions and encryption
# - Customer managed KMS key (CMK)
# - Private S3 bucket encrypted with SSE-KMS + bucket policy (TLS required, key enforced)
# - Application secret in Secrets Manager
# - EC2 reading the bucket and the secret WITHOUT access keys (role via LabInstanceProfile)
# -----------------------------------------------------------------------------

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

data "aws_caller_identity" "me" {}

locals {
  name       = "codashop-${var.student}"
  bucket     = "${local.name}-data-${data.aws_caller_identity.me.account_id}"
  bucket_arn = "arn:aws:s3:::${local.bucket}"
}

# --- KMS ----------------------------------------------------------------------
resource "aws_kms_key" "data" {
  description             = "CMK CodaShop ${var.student}"
  enable_key_rotation     = true
  deletion_window_in_days = 7 # minimum value: mind the cost ($1/month/key)
}

resource "aws_kms_alias" "data" {
  name          = "alias/${local.name}-data"
  target_key_id = aws_kms_key.data.key_id
}

# --- S3 -----------------------------------------------------------------------
# The Learner Lab denies s3:GetBucketObjectLockConfiguration, which the
# aws_s3_bucket resource always reads. The bucket itself is therefore created
# with the AWS CLI; everything else stays managed by Terraform.
resource "terraform_data" "bucket" {
  input = local.bucket

  provisioner "local-exec" {
    command = "aws s3api create-bucket --bucket ${self.input} --region ${var.region} && aws s3api put-bucket-tagging --bucket ${self.input} --tagging 'TagSet=[{Key=Project,Value=codashop},{Key=Owner,Value=${var.student}},{Key=Env,Value=lab}]'"
  }

  provisioner "local-exec" {
    when    = destroy
    command = "../scripts/rm-bucket.sh ${self.output}" # lab only: deletes every version
  }
}

resource "aws_s3_bucket_public_access_block" "data" {
  bucket                  = terraform_data.bucket.output
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "data" {
  bucket = terraform_data.bucket.output
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "data" {
  bucket = terraform_data.bucket.output

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.data.arn
    }
    bucket_key_enabled = true
  }
}

# Resource-based policy: IAM users cannot be created in the
# Learner Lab, but policies attached to resources can be written.
data "aws_iam_policy_document" "bucket" {
  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]
    resources = [
      local.bucket_arn,
      "${local.bucket_arn}/*",
    ]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }

  statement {
    sid       = "DenyWrongKmsKey"
    effect    = "Deny"
    actions   = ["s3:PutObject"]
    resources = ["${local.bucket_arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "StringNotEqualsIfExists"
      variable = "s3:x-amz-server-side-encryption-aws-kms-key-id"
      values   = [aws_kms_key.data.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "data" {
  bucket     = terraform_data.bucket.output
  policy     = data.aws_iam_policy_document.bucket.json
  depends_on = [aws_s3_bucket_public_access_block.data]
}

resource "aws_s3_object" "catalogue" {
  bucket       = terraform_data.bucket.output
  key          = "catalogue/produits.json"
  content      = jsonencode([{ id = 1, nom = "Mug CODA", prix = 12 }, { id = 2, nom = "Sweat CODA", prix = 35 }])
  content_type = "application/json"
  kms_key_id   = aws_kms_key.data.arn
  depends_on   = [aws_s3_bucket_server_side_encryption_configuration.data]
}

# --- Secrets Manager ----------------------------------------------------------
resource "random_password" "db" {
  length  = 24
  special = false
}

resource "aws_secretsmanager_secret" "db" {
  name                    = "${local.name}/db"
  kms_key_id              = aws_kms_key.data.arn
  recovery_window_in_days = 0 # immediate deletion on destroy (lab)
}

resource "aws_secretsmanager_secret_version" "db" {
  secret_id = aws_secretsmanager_secret.db.id
  secret_string = jsonencode({
    username = "codashop"
    password = random_password.db.result
  })
}

# --- Outputs ------------------------------------------------------------------
output "bucket" {
  value = terraform_data.bucket.output
}

output "kms_key_arn" {
  value = aws_kms_key.data.arn
}

output "secret_name" {
  value = aws_secretsmanager_secret.db.name
}

output "tests" {
  description = "Commandes à lancer DEPUIS l'EC2 du TP2 (aucune clé d'accès sur la machine !)"
  value       = <<-EOT
    aws s3 cp s3://${local.bucket}/catalogue/produits.json - --region ${var.region}
    aws secretsmanager get-secret-value --secret-id ${aws_secretsmanager_secret.db.name} --query SecretString --output text --region ${var.region}
    # Doit ECHOUER (clé KMS non autorisée par la bucket policy) :
    echo test | aws s3 cp - s3://${local.bucket}/test.txt --sse aws:kms --sse-kms-key-id alias/aws/s3 --region ${var.region}
  EOT
}
