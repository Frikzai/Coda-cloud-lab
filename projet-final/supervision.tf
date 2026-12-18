resource "aws_sns_topic" "alerts" {
  name = "${local.name}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "unhealthy_tasks" {
  alarm_name          = "${local.name}-unhealthy-tasks"
  alarm_description   = "Au moins une tâche ne répond plus au health check"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "UnHealthyHostCount"
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"

  dimensions = {
    LoadBalancer = aws_lb.web.arn_suffix
    TargetGroup  = aws_lb_target_group.web.arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "http_5xx" {
  alarm_name          = "${local.name}-alb-5xx"
  alarm_description   = "L'ALB renvoie des erreurs 5xx (plus aucune tâche saine ?)"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "HTTPCode_ELB_5XX_Count"
  statistic           = "Sum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 5
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"

  dimensions = {
    LoadBalancer = aws_lb.web.arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "cpu_high" {
  alarm_name          = "${local.name}-cpu-high"
  alarm_description   = "CPU moyen du service > 80 % pendant 2 minutes"
  namespace           = "AWS/ECS"
  metric_name         = "CPUUtilization"
  statistic           = "Average"
  period              = 60
  evaluation_periods  = 2
  threshold           = 80
  comparison_operator = "GreaterThanThreshold"

  dimensions = {
    ClusterName = aws_ecs_cluster.main.name
    ServiceName = aws_ecs_service.web.name
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_metric_alarm" "latency" {
  alarm_name          = "${local.name}-latency-p95"
  alarm_description   = "Latence p95 > 1 s : les clients attendent"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "TargetResponseTime"
  extended_statistic  = "p95"
  period              = 60
  evaluation_periods  = 3
  threshold           = 1
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"

  dimensions = {
    LoadBalancer = aws_lb.web.arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

# Alarme composite
resource "aws_cloudwatch_composite_alarm" "site_down" {
  alarm_name        = "${local.name}-site-indisponible"
  alarm_description = "Site indisponible : tâches en échec ET erreurs 5xx en même temps"
  alarm_rule        = "ALARM(\"${aws_cloudwatch_metric_alarm.unhealthy_tasks.alarm_name}\") AND ALARM(\"${aws_cloudwatch_metric_alarm.http_5xx.alarm_name}\")"

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}

# Dashboard CloudWatch
resource "aws_cloudwatch_dashboard" "main" {
  dashboard_name = "${local.name}-ops"

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "text", x = 0, y = 0, width = 24, height = 1

        properties = {
          markdown = "## CodaShop v1.0 - ${var.student} - tableau de bord d'exploitation"
        }
      },
      {
        type = "metric", x = 0, y = 1, width = 12, height = 6

        properties = {
          title  = "Trafic et erreurs (ALB)"
          region = var.region
          stat   = "Sum"
          period = 60

          metrics = [
            ["AWS/ApplicationELB", "RequestCount", "LoadBalancer", aws_lb.web.arn_suffix],
            [".", "HTTPCode_Target_2XX_Count", ".", "."],
            [".", "HTTPCode_ELB_5XX_Count", ".", "."]
          ]
        }
      },
      {
        type = "metric", x = 12, y = 1, width = 12, height = 6

        properties = {
          title  = "Latence p50 / p95"
          region = var.region
          period = 60

          metrics = [
            ["AWS/ApplicationELB", "TargetResponseTime", "LoadBalancer", aws_lb.web.arn_suffix, { stat = "p50" }],
            ["...", { stat = "p95" }]
          ]
        }
      },
      {
        type = "metric", x = 0, y = 7, width = 12, height = 6

        properties = {
          title  = "Saturation : CPU et mémoire du service"
          region = var.region
          stat   = "Average"
          period = 60

          metrics = [
            ["AWS/ECS", "CPUUtilization", "ClusterName", aws_ecs_cluster.main.name, "ServiceName", aws_ecs_service.web.name],
            [".", "MemoryUtilization", ".", ".", ".", "."]
          ]

          annotations = {
            horizontal = [
              {
                label = "Cible auto-scaling"
                value = var.cpu_target
              }
            ]
          }
        }
      },
      {
        type = "metric", x = 12, y = 7, width = 12, height = 6

        properties = {
          title  = "Tâches saines / en échec"
          region = var.region
          stat   = "Maximum"
          period = 60

          metrics = [
            ["AWS/ApplicationELB", "HealthyHostCount", "TargetGroup", aws_lb_target_group.web.arn_suffix, "LoadBalancer", aws_lb.web.arn_suffix],
            [".", "UnHealthyHostCount", ".", ".", ".", "."]
          ]
        }
      },
      {
        type = "alarm", x = 0, y = 13, width = 24, height = 3

        properties = {
          title = "État des alarmes"

          alarms = [
            aws_cloudwatch_metric_alarm.unhealthy_tasks.arn,
            aws_cloudwatch_metric_alarm.http_5xx.arn,
            aws_cloudwatch_metric_alarm.cpu_high.arn,
            aws_cloudwatch_metric_alarm.latency.arn,
            aws_cloudwatch_composite_alarm.site_down.arn
          ]
        }
      }
    ]
  })
}
