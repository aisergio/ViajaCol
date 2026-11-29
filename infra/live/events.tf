# Calendario de fiestas (spec 005): una fila por edición, con la fiesta como clave de partición y la
# fecha de inicio como clave de orden (research D-01). Las filas salen de la semilla versionada: cambiar
# una fecha es editar el JSON y aplicar, sin publicar el sitio (research D-02).

locals {
  # Todas las ediciones con la misma forma, para que `for_each` reciba un mapa de un solo tipo.
  festival_editions = {
    for edition in jsondecode(file("${path.module}/seeds/festival-editions.json")) :
    "${edition.festival}/${edition.start}" => {
      festival = edition.festival
      start    = edition.start
      end      = edition.end
      status   = edition.status
      source   = edition.source
      rule     = try(tostring(edition.rule), null)
      note_es  = try(tostring(edition.note.es), null)
      note_en  = try(tostring(edition.note.en), null)
    }
  }
}

resource "aws_dynamodb_table" "events" {
  #checkov:skip=CKV_AWS_119:Cifrado con la clave propia de AWS; una CMK cuesta US$1 al mes.
  #checkov:skip=CKV_AWS_28:Sin recuperación a un punto en el tiempo: la semilla versionada es la copia de los datos.
  name                        = "${var.project}-events"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "festival"
  range_key                   = "start"
  deletion_protection_enabled = false

  attribute {
    name = "festival"
    type = "S"
  }

  attribute {
    name = "start"
    type = "S"
  }
}

resource "aws_dynamodb_table_item" "festival_edition" {
  for_each = local.festival_editions

  table_name = aws_dynamodb_table.events.name
  hash_key   = aws_dynamodb_table.events.hash_key
  range_key  = aws_dynamodb_table.events.range_key

  # La regla y la nota son opcionales: un atributo nulo no se escribe.
  item = jsonencode({
    for name, value in {
      festival = { S = each.value.festival }
      start    = { S = each.value.start }
      end      = { S = each.value.end }
      status   = { S = each.value.status }
      source   = { S = each.value.source }
      rule     = each.value.rule == null ? null : { S = each.value.rule }
      note = each.value.note_es == null ? null : {
        M = { es = { S = each.value.note_es }, en = { S = each.value.note_en } }
      }
    } : name => value if value != null
  })
}

# La función solo lee: la API pública no escribe nada (constitución V).
data "aws_iam_policy_document" "events" {
  statement {
    sid       = "EventsTable"
    actions   = ["dynamodb:Scan", "dynamodb:Query"]
    resources = [aws_dynamodb_table.events.arn]
  }
}

resource "aws_iam_role_policy" "web_events" {
  name   = "events"
  role   = module.web.role_name
  policy = data.aws_iam_policy_document.events.json
}

output "events_table" {
  description = "Tabla de las ediciones de las fiestas."
  value       = aws_dynamodb_table.events.name
}
