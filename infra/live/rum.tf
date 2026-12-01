# RUM (spec 011): `/api/rum` escribe una línea EMF por navegación en el registro de la función y
# CloudWatch Logs extrae las métricas del namespace ViajaCol/RUM (research D-01). No hace falta ningún
# permiso nuevo: la función ya escribe en su grupo de registros. Aquí van el tablero (los tres primeros
# son gratis) y una consulta guardada de Logs Insights con el p75 por ruta.

locals {
  rum_namespace = "ViajaCol/RUM"
  rum_metric    = { for name in ["LCP", "INP", "CLS", "FCP", "TTFB"] : name => [local.rum_namespace, name, "Zone", "web"] }

  # p75 por ruta: la ruta, el idioma y el tipo de navegación van como propiedades de la línea EMF, no como
  # dimensiones (research D-02), así que se calculan aquí sin crear métricas.
  rum_by_route_query = <<-EOT
    filter event = "rum"
    | stats count(*) as navegaciones, pct(LCP, 75) as LCP_p75, pct(INP, 75) as INP_p75, pct(CLS, 75) as CLS_p75, pct(TTFB, 75) as TTFB_p75 by route
    | sort navegaciones desc
  EOT
}

resource "aws_cloudwatch_dashboard" "rum" {
  dashboard_name = "${var.project}-rum"
  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6
        properties = {
          title   = "p75 de carga (ms): LCP, FCP y TTFB"
          region  = var.region
          view    = "timeSeries"
          stat    = "p75"
          period  = 3600
          metrics = [local.rum_metric.LCP, local.rum_metric.FCP, local.rum_metric.TTFB]
          yAxis   = { left = { min = 0 } }
          annotations = {
            horizontal = [{ label = "LCP bueno (2,5 s)", value = 2500 }]
          }
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 6
        height = 6
        properties = {
          title   = "p75 de INP (ms)"
          region  = var.region
          view    = "timeSeries"
          stat    = "p75"
          period  = 3600
          metrics = [local.rum_metric.INP]
          yAxis   = { left = { min = 0 } }
          annotations = {
            horizontal = [{ label = "Bueno (200 ms)", value = 200 }]
          }
        }
      },
      {
        type   = "metric"
        x      = 18
        y      = 0
        width  = 6
        height = 6
        properties = {
          title   = "p75 de CLS"
          region  = var.region
          view    = "timeSeries"
          stat    = "p75"
          period  = 3600
          metrics = [local.rum_metric.CLS]
          yAxis   = { left = { min = 0 } }
          annotations = {
            horizontal = [{ label = "Bueno (0,1)", value = 0.1 }]
          }
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6
        properties = {
          title   = "Muestras por hora"
          region  = var.region
          view    = "timeSeries"
          stat    = "SampleCount"
          period  = 3600
          metrics = [for name in ["LCP", "INP", "CLS", "FCP", "TTFB"] : local.rum_metric[name]]
        }
      },
      {
        type   = "log"
        x      = 12
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "p75 por ruta (Logs Insights)"
          region = var.region
          view   = "table"
          query  = "SOURCE '${module.web.log_group_name}' | ${trimspace(local.rum_by_route_query)}"
        }
      },
    ]
  })
}

resource "aws_cloudwatch_query_definition" "rum_by_route" {
  name            = "${var.project}/rum-por-ruta"
  log_group_names = [module.web.log_group_name]
  query_string    = trimspace(local.rum_by_route_query)
}

output "rum_dashboard" {
  description = "Tablero de Web Vitals de los visitantes (RUM)."
  value       = aws_cloudwatch_dashboard.rum.dashboard_name
}
