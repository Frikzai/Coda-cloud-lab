# -----------------------------------------------------------------------------
# TP6 - High availability: ALB + multi-AZ Auto Scaling Group (STUDENT SKELETON)
# Fill in the "TODO" blocks (health check and ASG), then plan / apply.
# Reuses the TP2 VPC. Instances are reachable ONLY through the ALB.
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

variable "instance_type" {
  type    = string
  default = "t3.micro"
}

variable "min_size" {
  type    = number
  default = 2
}

variable "max_size" {
  type    = number
  default = 4
}

variable "admin_cidr" {
  description = "Ton IP publique /32 pour le SSH (expériences du TP)"
  type        = string
}

variable "cpu_target" {
  description = "Cible de CPU moyen (%) pour l'auto-scaling"
  type        = number
  default     = 50
}

locals {
  name = "codashop-${var.student}"
}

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

data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

# --- Security groups: Internet -> ALB -> instances ---------------------------
resource "aws_security_group" "alb" {
  name        = "${local.name}-alb-sg"
  description = "HTTP public vers ALB"
  vpc_id      = data.aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "alb_http" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "alb_to_app" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}

resource "aws_security_group" "app" {
  name        = "${local.name}-app-sg"
  description = "HTTP depuis ALB uniquement"
  vpc_id      = data.aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "app_from_alb" {
  security_group_id            = aws_security_group.app.id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}

resource "aws_vpc_security_group_ingress_rule" "app_ssh" {
  security_group_id = aws_security_group.app.id
  description       = "SSH admin (TP uniquement)"
  cidr_ipv4         = var.admin_cidr
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
}

resource "aws_vpc_security_group_egress_rule" "app_all" {
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

# --- Load balancer ------------------------------------------------------------
resource "aws_lb" "web" {
  name               = "${local.name}-alb"
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = data.aws_subnets.public.ids
}

resource "aws_lb_target_group" "web" {
  name                 = "${local.name}-tg"
  port                 = 80
  protocol             = "HTTP"
  vpc_id               = data.aws_vpc.main.id
  deregistration_delay = 10

  # TODO 1: add a "health_check" block so the ALB only sends traffic to healthy instances.
  #   - path: the user data creates a /health page
  #   - check every 10 s, 2 successes = healthy, 2 failures = unhealthy, 5 s timeout
  #   Question: what happens if you forget it, or if the path is wrong?
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.web.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

# --- Launch template + ASG ----------------------------------------------------
resource "aws_launch_template" "web" {
  name_prefix   = "${local.name}-lt-"
  image_id      = data.aws_ami.al2023.id
  instance_type = var.instance_type
  key_name      = "vockey"

  iam_instance_profile {
    name = "LabInstanceProfile"
  }

  network_interfaces {
    associate_public_ip_address = true # no NAT in the lab: public IP needed for dnf
    security_groups             = [aws_security_group.app.id]
  }

  metadata_options {
    http_tokens = "required"
  }

  # 1-minute EC2 metrics (5 min otherwise): more responsive alarms in TP7
  monitoring {
    enabled = true
  }

  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      volume_size = 8
      volume_type = "gp3"
      encrypted   = true
    }
  }

  user_data = base64encode(templatefile("${path.module}/user_data.sh.tftpl", {
    student = var.student
  }))

  tag_specifications {
    resource_type = "volume"
    tags = {
      Project = "codashop"
      Owner   = var.student
      TP      = "tp06"
    }
  }

  tag_specifications {
    resource_type = "instance"
    tags = {
      Name    = "${local.name}-asg"
      Project = "codashop"
      Owner   = var.student
      TP      = "tp06"
    }
  }
}

resource "aws_autoscaling_group" "web" {
  name                      = "${local.name}-asg"

  # TODO 2: size and place the group
  #   - min / max / desired: use var.min_size and var.max_size (desired = min)
  #   - vpc_zone_identifier: the public subnets of BOTH AZs (see data.aws_subnets.public)
  #   - target_group_arns: register the instances in the ALB target group
  min_size            = null # TODO
  max_size            = null # TODO
  desired_capacity    = null # TODO
  vpc_zone_identifier = null # TODO
  target_group_arns   = null # TODO

  # TODO 3: replace unhealthy instances based on the ALB health check, not only EC2 status.
  #   Set health_check_type ("EC2" or "ELB"?) and a grace period of 90 s.
  health_check_type         = null # TODO
  health_check_grace_period = null # TODO

  launch_template {
    id      = aws_launch_template.web.id
    version = aws_launch_template.web.latest_version
  }

  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 50
    }
  }

  # Group metrics used by the TP7 dashboard
  enabled_metrics = ["GroupInServiceInstances", "GroupDesiredCapacity", "GroupTotalInstances"]

  tag {
    key                 = "Project"
    value               = "codashop"
    propagate_at_launch = true
  }

  tag {
    key                 = "Owner"
    value               = var.student
    propagate_at_launch = true
  }

  # Auto scaling drives capacity: Terraform must not reset it to 2
  lifecycle {
    ignore_changes = [desired_capacity]
  }
}

resource "aws_autoscaling_policy" "cpu" {
  name                   = "${local.name}-cpu-target"
  autoscaling_group_name = aws_autoscaling_group.web.name
  policy_type            = "TargetTrackingScaling"

  target_tracking_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ASGAverageCPUUtilization"
    }
    target_value = var.cpu_target
  }
}

output "alb_url" {
  value = "http://${aws_lb.web.dns_name}"
}

output "watch_command" {
  description = "Observe la répartition entre instances / AZ"
  value       = "while true; do curl -s http://${aws_lb.web.dns_name} | grep -o 'i-[0-9a-f]* [a-z0-9-]*'; sleep 1; done"
}
