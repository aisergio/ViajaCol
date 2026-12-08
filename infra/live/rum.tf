# RUM (spec 011; distribuido por zona en la spec 014): la ruta RUM de cada zona escribe una línea EMF por navegación en el registro de la función y
# CloudWatch Logs extrae las métricas del namespace ViajaCol/RUM (research D-01). No hace falta ningún
# permiso nuevo: la función ya escribe en su grupo de registros. Aquí van el tablero (los tres primeros
# son gratis) y una consulta guardada de Logs Insights con el p75 por ruta.

locals {
  rum_namespace = "ViajaCol/RUM"
  # RUM distribuido (spec 014, contracts/rum.md): cada zona escribe sus líneas EMF con la dimensión Zone en
  # su propio grupo de registros. Cada gráfico muestra una serie por zona.
  rum_series     = { for name in ["LCP", "INP", "CLS", "FCP", "TTFB"] : name => [for zone in local.zone_names : [local.rum_namespace, name, "Zone", zone]] }
  rum_log_groups = concat([module.web.log_group_name], [for name, zone in module.zone : zone.log_group_name])

  # p75 por ruta: la ruta, el idioma y el tipo de navegación van como propiedades de la línea EMF, no como
  # dimensiones (research D-02), así que se calculan aquí sin crear métricas.
  rum_by_route_query = <<-EOT
    filter event = "rum"
    | stats count(*) as navegaciones, pct(LCP, 75) as LCP_p75, pct(INP, 75) as INP_p75, pct(CLS, 75) as CLS_p75, pct(TTFB, 75) as TTFB_p75 by Zone, route
    | sort navegaciones desc
  EOT

  # Asistente (spec 012, research D-11): una línea por mensaje en el registro de web, sin texto.
  assistant_query = <<-EOT
    filter event = "asistente"
    | stats count(*) as mensajes, pct(firstMs, 75) as primer_texto_p75_ms, pct(totalMs, 75) as total_p75_ms by zone, provider, outcome
    | sort mensajes desc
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
          metrics = concat(local.rum_series.LCP, local.rum_series.FCP, local.rum_series.TTFB)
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
          metrics = local.rum_series.INP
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
          metrics = local.rum_series.CLS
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
          title  = "Muestras por hora"
          region = var.region
          view   = "timeSeries"
          stat   = "SampleCount"
          period = 3600
          # concat y no flatten: flatten también aplana cada serie, y CloudWatch exige listas de cadenas.
          metrics = concat([for name in ["LCP", "INP", "CLS", "FCP", "TTFB"] : local.rum_series[name]]...)
        }
      },
      {
        type   = "log"
        x      = 12
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "p75 por zona y ruta (Logs Insights)"
          region = var.region
          view   = "table"
          query  = "${join(" | ", [for group in local.rum_log_groups : "SOURCE '${group}'"])} | ${trimspace(local.rum_by_route_query)}"
        }
      },
      {
        type   = "log"
        x      = 0
        y      = 12
        width  = 24
        height = 6
        properties = {
          title  = "Asistente: mensajes y tiempos por zona, proveedor y resultado (Logs Insights)"
          region = var.region
          view   = "table"
          query  = "SOURCE '${module.web.log_group_name}' | ${trimspace(local.assistant_query)}"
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
