# -----------------------------------------------------------------------------
# TP3 - Containers: CodaShop on ECS Fargate
# Reuses the TP2 VPC (looked up by its tags), creates an ECS cluster,
# an nginx task definition and a Fargate service exposed on a public IP.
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

variable "desired_count" {
  description = "Nombre de conteneurs à faire tourner"
  type        = number
  default     = 1
}

variable "image" {
  description = "Image du conteneur (ECR public pour éviter le rate-limit Docker Hub)"
  type        = string
  default     = "public.ecr.aws/nginx/nginx:stable"
}

variable "nocturne_image" {
  description = "Second site in the same task, on port 8080 (empty = shop only)"
  type        = string
  default     = ""
}

locals {
  name  = "codashop-${var.student}"
  nginx    = var.image == "public.ecr.aws/nginx/nginx:stable"
  nocturne = var.nocturne_image != ""
}

# --- Existing resources lookup (TP2) -----------------------------------------
data "aws_vpc" "main" {
  tags = { Name = "${local.name}-vpc" }
}

data "aws_subnets" "public" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.main.id]
  }
  tags = { Tier = "public" }
}

# Learner Lab: roles cannot be created -> use LabRole
data "aws_iam_role" "lab" {
  name = "LabRole"
}

# --- Service networking -------------------------------------------------------
resource "aws_security_group" "ecs" {
  name        = "${local.name}-ecs-sg"
  description = "HTTP vers les taches Fargate"
  vpc_id      = data.aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "ecs_nocturne" {
  count             = local.nocturne ? 1 : 0
  security_group_id = aws_security_group.ecs.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 8080
  to_port           = 8080
}

resource "aws_vpc_security_group_ingress_rule" "ecs_http" {
  security_group_id = aws_security_group.ecs.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "ecs_all" {
  security_group_id = aws_security_group.ecs.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

# --- B1: private image registry -----------------------------------------------
resource "aws_ecr_repository" "app" {
  name         = local.name
  force_delete = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_repository" "nocturne" {
  name         = "${local.name}-nocturne"
  force_delete = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

# --- ECS ----------------------------------------------------------------------
resource "aws_cloudwatch_log_group" "app" {
  name              = "/ecs/${local.name}"
  retention_in_days = 3
}

resource "aws_ecs_cluster" "main" {
  name = "${local.name}-cluster"

  setting {
    name  = "containerInsights"
    value = "disabled" # can be enabled in TP7, but it is billed
  }
}

resource "aws_ecs_task_definition" "web" {
  family                   = "${local.name}-web"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = data.aws_iam_role.lab.arn
  task_role_arn            = data.aws_iam_role.lab.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode(concat([
    {
      name      = "web"
      image     = var.image
      essential = true
      portMappings = [{
        containerPort = 80
        protocol      = "tcp"
      }]
      # Default nginx image only: custom page injected at startup
      entryPoint = local.nginx ? ["sh", "-c"] : null
      command = local.nginx ? [
        "echo \"<h1>CodaShop conteneurise - ${var.student}</h1><p>Host: $(hostname)</p>\" > /usr/share/nginx/html/index.html && exec nginx -g 'daemon off;'"
      ] : null
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.app.name
          awslogs-region        = var.region
          awslogs-stream-prefix = "web"
        }
      }
    }
    ], [for c in [{
      name      = "nocturne"
      image     = var.nocturne_image
      essential = true
      portMappings = [{
        containerPort = 8080
        protocol      = "tcp"
      }]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.app.name
          awslogs-region        = var.region
          awslogs-stream-prefix = "nocturne"
        }
      }
  }] : c if local.nocturne]))
}

resource "aws_ecs_service" "web" {
  name            = "${local.name}-web"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.web.arn
  desired_count   = var.desired_count
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = data.aws_subnets.public.ids
    security_groups  = [aws_security_group.ecs.id]
    assign_public_ip = true
  }
}

output "ecr_repository_url" {
  value = aws_ecr_repository.app.repository_url
}

output "nocturne_ecr_repository_url" {
  value = aws_ecr_repository.nocturne.repository_url
}

output "find_task_ip" {
  description = "Commande pour récupérer l'IP publique de la tâche"
  value       = <<-EOT
    TASK=$(aws ecs list-tasks --cluster ${aws_ecs_cluster.main.name} --service-name ${aws_ecs_service.web.name} --query 'taskArns[0]' --output text)
    [ "$TASK" != "None" ] || { echo "Aucune tâche lancée pour l'instant, réessaie dans 30 s" >&2; exit 1; }
    ENI=$(aws ecs describe-tasks --cluster ${aws_ecs_cluster.main.name} --tasks $TASK --query "tasks[0].attachments[0].details[?name=='networkInterfaceId'].value" --output text)
    [ -n "$ENI" ] || { echo "Tâche en cours de démarrage, réessaie dans 30 s" >&2; exit 1; }
    aws ec2 describe-network-interfaces --network-interface-ids $ENI --query 'NetworkInterfaces[0].Association.PublicIp' --output text
  EOT
}
