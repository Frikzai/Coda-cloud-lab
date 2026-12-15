# -----------------------------------------------------------------------------
# TP2 - CodaShop network foundation as code (STUDENT SKELETON)
# Fill in every "TODO" block, then: terraform fmt && terraform validate && terraform plan
# Hints: https://registry.terraform.io/providers/hashicorp/aws/latest/docs
# -----------------------------------------------------------------------------

data "aws_availability_zones" "available" {
  state = "available"
}

locals {
  azs  = slice(data.aws_availability_zones.available.names, 0, 2)
  name = "codashop-${var.student}"
}

resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = { Name = "${local.name}-vpc" }
}

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${local.name}-igw" }
}

# 10.10.0.0/24 and 10.10.1.0/24 -> public; 10.10.10.0/24 and 10.10.11.0/24 -> private
resource "aws_subnet" "public" {
  count  = length(local.azs)
  vpc_id = aws_vpc.main.id

  # TODO 1: public subnets 10.10.0.0/24 and 10.10.1.0/24, one per AZ.
  #   - cidr_block: use cidrsubnet(var.vpc_cidr, 8, count.index)
  #   - availability_zone: pick local.azs[count.index]
  #   - map_public_ip_on_launch: instances must get a public IP automatically
  cidr_block              = cidrsubnet(var.vpc_cidr, 8, count.index)
  availability_zone       = local.azs[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name = "${local.name}-public-${local.azs[count.index]}"
    Tier = "public"
  }
}

resource "aws_subnet" "private" {
  count             = length(local.azs)
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 10)
  availability_zone = local.azs[count.index]

  tags = {
    Name = "${local.name}-private-${local.azs[count.index]}"
    Tier = "private"
  }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = { Name = "${local.name}-rt-public" }
}

resource "aws_route_table_association" "public" {
  count          = length(aws_subnet.public)
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# No NAT Gateway on purpose (~$33/month): private subnets stay
# isolated. Discussed in the FinOps lab.

# -----------------------------------------------------------------------------
# Web security group: HTTP for everyone, SSH only from your IP
# -----------------------------------------------------------------------------
resource "aws_security_group" "web" {
  name        = "${local.name}-web-sg"
  description = "HTTP public, SSH admin uniquement"
  vpc_id      = aws_vpc.main.id

  tags = { Name = "${local.name}-web-sg" }
}

# TODO 3: two ingress rules on aws_security_group.web
#   - "http": TCP 80 from anywhere (0.0.0.0/0)
#   - "ssh":  TCP 22 ONLY from var.admin_cidr (your Codespace IP, set by setup.sh)
#   Use the resource type aws_vpc_security_group_ingress_rule (see the egress rule below).
resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.web.id
  description       = "HTTP"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_ingress_rule" "ssh" {
  security_group_id = aws_security_group.web.id
  description       = "SSH admin"
  cidr_ipv4         = var.admin_cidr
  ip_protocol       = "tcp"
  from_port         = 22
  to_port           = 22
}

resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.web.id
  description       = "Sortie libre"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

# -----------------------------------------------------------------------------
# Web instance: Amazon Linux 2023 + nginx
# -----------------------------------------------------------------------------
data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

resource "aws_instance" "web" {
  ami                    = data.aws_ami.al2023.id
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public[0].id
  vpc_security_group_ids = [aws_security_group.web.id]
  key_name               = var.key_name

  # IAM profile provided by the Learner Lab (roles cannot be created)
  iam_instance_profile = "LabInstanceProfile"

  root_block_device {
    volume_type = "gp3"
    volume_size = 8
    encrypted   = true
  }

  metadata_options {
    http_tokens = "required" # IMDSv2 required (security best practice)
  }

  user_data_replace_on_change = true
  user_data = templatefile("${path.module}/user_data.sh.tftpl", {
    student = var.student
    bucket  = aws_s3_bucket.site.id
    region  = var.region
    version = sha1(join(",", [for o in aws_s3_object.site : o.source_hash]))
  })

  tags = { Name = "${local.name}-web" }
}
