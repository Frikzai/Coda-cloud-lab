# -----------------------------------------------------------------------------
# Projet final - Données chiffrées (thème 3 : sécurité)
# Reprise du TP4 dans la stack « prod » :
# - clé KMS gérée par l'équipe (CMK), rotation annuelle
# - bucket S3 privé, versionné, chiffré SSE-KMS (créé par la CLI, comme au TP4)
# - bucket policy : TLS obligatoire et clé KMS imposée
# - secret applicatif dans Secrets Manager, chiffré par la même clé
# Noms en local.name (codashop-<prénom>-prod) : aucun conflit avec le TP4.
# -----------------------------------------------------------------------------

data "aws_caller_identity" "me" {}

locals {
  data_bucket     = "${local.name}-data-${data.aws_caller_identity.me.account_id}"
  data_bucket_arn = "arn:aws:s3:::${local.data_bucket}"
}

# --- KMS ----------------------------------------------------------------------
resource "aws_kms_key" "data" {
  description             = "CMK CodaShop prod ${var.student}"
  enable_key_rotation     = true
  deletion_window_in_days = 7 # minimum : la clé coûte 1 $/mois tant qu'elle existe
}

resource "aws_kms_alias" "data" {
  name          = "alias/${local.name}-data"
  target_key_id = aws_kms_key.data.key_id
}

# --- S3 -----------------------------------------------------------------------
# Le Learner Lab refuse s3:GetBucketObjectLockConfiguration, que la ressource
# aws_s3_bucket lit toujours : le bucket est donc créé par la CLI, le reste
# (blocage public, versioning, chiffrement, policy) reste géré par Terraform.
resource "terraform_data" "data_bucket" {
  input = local.data_bucket

  provisioner "local-exec" {
    command = "aws s3api create-bucket --bucket ${self.input} --region ${var.region} && aws s3api put-bucket-tagging --bucket ${self.input} --tagging 'TagSet=[{Key=Project,Value=codashop},{Key=Owner,Value=${var.student}},{Key=TP,Value=projet-final},{Key=Env,Value=prod}]'"
  }

  provisioner "local-exec" {
    when    = destroy
    command = "../scripts/rm-bucket.sh ${self.output}" # supprime toutes les versions puis le bucket
  }
}

resource "aws_s3_bucket_public_access_block" "data" {
  bucket                  = terraform_data.data_bucket.output
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "data" {
  bucket = terraform_data.data_bucket.output
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "data" {
  bucket = terraform_data.data_bucket.output

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.data.arn
    }
    bucket_key_enabled = true # moins d'appels KMS, donc moins cher
  }
}

# Politique attachée au bucket : on ne peut pas créer d'utilisateurs IAM dans
# le Learner Lab, mais on peut écrire des politiques sur les ressources.
data "aws_iam_policy_document" "data_bucket" {
  statement {
    sid       = "DenyInsecureTransport"
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [local.data_bucket_arn, "${local.data_bucket_arn}/*"]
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
    resources = ["${local.data_bucket_arn}/*"]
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
  bucket     = terraform_data.data_bucket.output
  policy     = data.aws_iam_policy_document.data_bucket.json
  depends_on = [aws_s3_bucket_public_access_block.data]
}

resource "aws_s3_object" "catalogue" {
  bucket       = terraform_data.data_bucket.output
  key          = "catalogue/produits.json"
  content      = jsonencode([{ id = 1, nom = "Mug CODA", prix = 12 }, { id = 2, nom = "Sweat CODA", prix = 35 }])
  content_type = "application/json"
  kms_key_id   = aws_kms_key.data.arn
  depends_on   = [aws_s3_bucket_server_side_encryption_configuration.data, aws_s3_bucket_policy.data]
}

# --- Secrets Manager ----------------------------------------------------------
# La valeur est générée par Terraform : elle n'est jamais écrite dans le code.
resource "random_password" "db" {
  length  = 24
  special = false
}

resource "aws_secretsmanager_secret" "db" {
  name                    = "${local.name}/db"
  description             = "Identifiants de la base CodaShop (prod)"
  kms_key_id              = aws_kms_key.data.arn
  recovery_window_in_days = 0 # lab : suppression immédiate au destroy (en vraie prod : 7 à 30 jours)
}

resource "aws_secretsmanager_secret_version" "db" {
  secret_id = aws_secretsmanager_secret.db.id
  secret_string = jsonencode({
    username = "codashop"
    password = random_password.db.result
  })
}

# --- Sorties du thème sécurité -------------------------------------------------
output "data_bucket" {
  value = terraform_data.data_bucket.output
}

output "kms_key_arn" {
  value = aws_kms_key.data.arn
}

output "secret_name" {
  description = "Nom du secret (la valeur n'est jamais affichée)"
  value       = aws_secretsmanager_secret.db.name
}

output "security_tests" {
  description = "Preuves pour la démo sécurité (depuis le Codespace, compte prod)"
  value       = <<-EOT
    aws s3api get-bucket-encryption --bucket ${local.data_bucket} --query 'ServerSideEncryptionConfiguration.Rules[0]'
    aws s3 cp s3://${local.data_bucket}/catalogue/produits.json -
    aws secretsmanager describe-secret --secret-id ${aws_secretsmanager_secret.db.name} --query '[Name,KmsKeyId]'
    # Doit ECHOUER (AccessDenied) : clé KMS non autorisée par la bucket policy
    echo test | aws s3 cp - s3://${local.data_bucket}/test.txt --sse aws:kms --sse-kms-key-id alias/aws/s3
  EOT
}
