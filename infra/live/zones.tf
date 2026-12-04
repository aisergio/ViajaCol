# Microfrontends (spec 014): el mapa de zonas (packages/contracts/zones.json) es la fuente única del
# reparto por ruta. Cada zona distinta de la por defecto tiene su función (módulo nextjs-zone, con alias
# live y versiones), su origen en CloudFront y sus comportamientos, derivados con la misma regla de prefijo
# que packages/contracts/src/zones.ts (contracts/zonas.md).

locals {
  zone_map     = jsondecode(file("${path.module}/../../packages/contracts/zones.json"))
  default_zone = local.zone_map.defaultZone
  zone_names   = keys(local.zone_map.zones)
  extra_zones  = { for name, zone in local.zone_map.zones : name => zone if name != local.default_zone }

  # Zonas con el reparto activo (var.routed_zones). Una zona se puede crear y publicar antes de recibir
  # tráfico: así el corte no deja rutas sin servir (quickstart §5, patrón strangler fig).
  routed_zones = { for name, zone in local.extra_zones : name => zone if contains(var.routed_zones, name) }

  # Recursos con hash de cada zona, bajo su prefijo: siempre desde S3, con o sin reparto activo.
  zone_asset_behaviors = {
    for name, zone in local.extra_zones : name => "/${var.base_path}${zone.assetPrefix}/_next/static/*"
    if zone.assetPrefix != null
  }

  # Páginas (español e inglés) y API de cada zona con reparto activo: `/ViajaCol{r}*` y `/ViajaCol/en{r}*`.
  zone_route_behaviors = merge(concat(
    [for name, zone in local.routed_zones : { for route in zone.pages : "${name}${route}" => { zone = name, pattern = "/${var.base_path}${route}*" } }],
    [for name, zone in local.routed_zones : { for route in zone.pages : "${name}/en${route}" => { zone = name, pattern = "/${var.base_path}/en${route}*" } }],
    [for name, zone in local.routed_zones : { for route in zone.api : "${name}${route}" => { zone = name, pattern = "/${var.base_path}${route}*" } }],
  )...)

  # Variables por zona, sin secretos. Eventos solo lee su tabla: no tiene el secreto de la sesión (FR-013).
  zone_environment = {
    eventos = { EVENTS_TABLE = aws_dynamodb_table.events.name }
  }
}

module "zone" {
  source   = "../modules/nextjs-zone"
  for_each = local.extra_zones

  name            = "${var.project}-${each.key}"
  zone            = each.key
  base_path       = "/${var.base_path}"
  readiness_path  = "/api/${each.key}/health"
  layer_arns      = [aws_lambda_layer_version.lwa.arn]
  memory_mb       = var.zone_memory_mb
  alarm_topic_arn = aws_sns_topic.alerts.arn
  environment     = lookup(local.zone_environment, each.key, {})
}

# CloudFront invoca la Function URL de cada zona con OAC (los mismos dos permisos que la zona web).
resource "aws_lambda_permission" "zone_cloudfront_url" {
  for_each = local.extra_zones

  statement_id           = "AllowCloudFrontInvokeFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = module.zone[each.key].function_name
  qualifier              = module.zone[each.key].alias_name
  principal              = "cloudfront.amazonaws.com"
  source_arn             = aws_cloudfront_distribution.web.arn
  function_url_auth_type = "AWS_IAM"
}

resource "aws_lambda_permission" "zone_cloudfront_invoke" {
  for_each = local.extra_zones

  statement_id  = "AllowCloudFrontInvokeFunction"
  action        = "lambda:InvokeFunction"
  function_name = module.zone[each.key].function_name
  qualifier     = module.zone[each.key].alias_name
  principal     = "cloudfront.amazonaws.com"
  source_arn    = aws_cloudfront_distribution.web.arn
}

output "zone_functions" {
  description = "Función de cada zona (la por defecto es la de web)."
  value       = merge({ (local.default_zone) = module.web.function_name }, { for name, zone in module.zone : name => zone.function_name })
}

output "routed_zones" {
  description = "Zonas con el reparto activo en CloudFront."
  value       = keys(local.routed_zones)
}
