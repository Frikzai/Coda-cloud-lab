output "alb_url" {
  value = "http://${aws_lb.web.dns_name}"
}

output "ecr_repository_url" {
  value = aws_ecr_repository.app.repository_url
}

output "dashboard_url" {
  value = "https://${var.region}.console.aws.amazon.com/cloudwatch/home?region=${var.region}#dashboards/dashboard/${aws_cloudwatch_dashboard.main.dashboard_name}"
}

output "watch_command" {
  description = "Heure, code HTTP, tâche et AZ de chaque réponse (Ctrl+C pour arrêter)"
  value       = "while true; do r=$(curl -s -m 2 -w '\\n%%{http_code}' 'http://${aws_lb.web.dns_name}/?api=health'); echo \"$(date +%T) $${r##*$'\\n'} $(grep -o '\"instance\":\"[^\"]*\",\"az\":\"[^\"]*\"' <<< \"$r\")\"; sleep 1; done"
}

output "stop_task_command" {
  description = "Démo : arrête une tâche au hasard, ECS la remplace"
  value       = "aws ecs stop-task --cluster ${aws_ecs_cluster.main.name} --task $(aws ecs list-tasks --cluster ${aws_ecs_cluster.main.name} --service-name ${aws_ecs_service.web.name} --query 'taskArns[0]' --output text) --reason demo --query 'task.taskArn' --output text"
}

output "db_endpoint" {
  value = aws_db_instance.main.address
}

output "demo_env" {
  description = "Noms lus par demo.sh"
  value       = "${aws_ecs_cluster.main.name} ${aws_ecs_service.web.name} ${aws_sns_topic.alerts.arn} ${aws_cloudwatch_metric_alarm.cpu_high.alarm_name} ${aws_db_instance.main.identifier} ${var.min_tasks}"
}
