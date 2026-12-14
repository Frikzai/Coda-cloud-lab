output "vpc_id" {
  value = aws_vpc.main.id
}

output "public_subnet_ids" {
  value = aws_subnet.public[*].id
}

output "private_subnet_ids" {
  value = aws_subnet.private[*].id
}

output "web_url" {
  description = "Ouvre cette URL dans ton navigateur (patiente ~1 min après l'apply)"
  value       = "http://${aws_instance.web.public_ip}"
}

output "ssh_command" {
  value = "ssh -i ~/.ssh/labsuser.pem ec2-user@${aws_instance.web.public_ip}"
}
