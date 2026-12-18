# -----------------------------------------------------------------------------
# Projet final - Base de données et sauvegardes
# - RDS MySQL dans les subnets privés du VPC (aucune route Internet)
# - joignable sur 3306 depuis le security group des tâches seulement
# - chiffrée par la clé KMS de l'équipe, mot de passe = secret de donnees.tf
# - sauvegardes automatiques 7 jours + restauration à un instant donné
# - S3 : versions anciennes gardées 30 jours
# -----------------------------------------------------------------------------

data "aws_subnets" "private" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.main.id]
  }
  tags = { Tier = "private" }
}

resource "aws_db_subnet_group" "main" {
  name       = local.name
  subnet_ids = data.aws_subnets.private.ids
}

resource "aws_security_group" "db" {
  name        = "${local.name}-db-sg"
  description = "MySQL depuis les taches uniquement"
  vpc_id      = data.aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "db_from_tasks" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.tasks.id
  ip_protocol                  = "tcp"
  from_port                    = 3306
  to_port                      = 3306
}

resource "aws_db_instance" "main" {
  identifier     = "${local.name}-db"
  engine         = "mysql"
  engine_version = "8.0"
  instance_class = "db.t3.micro"

  allocated_storage = 20
  storage_type      = "gp3"
  storage_encrypted = true
  kms_key_id        = aws_kms_key.data.arn

  db_name  = "codashop"
  username = "codashop"
  password = random_password.db.result

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false
  multi_az               = false # lab : une zone (≈ 15 $/mois) ; en prod : true, environ le double

  backup_retention_period = 7
  backup_window           = "03:00-03:30"
  maintenance_window      = "sun:04:00-sun:04:30"
  copy_tags_to_snapshot   = true

  # lab : destroy sans snapshot final ; en prod : deletion_protection = true et snapshot final
  deletion_protection = false
  skip_final_snapshot = true
  apply_immediately   = true
}

resource "aws_s3_bucket_lifecycle_configuration" "data" {
  bucket = terraform_data.data_bucket.output

  rule {
    id     = "anciennes-versions-30-jours"
    status = "Enabled"
    filter {}

    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }
}
