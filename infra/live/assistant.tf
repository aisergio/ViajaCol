# Asistente de viaje (spec 012): contadores de los límites, el token de Workers AI y los permisos de la función
# web. El proveedor y los límites son variables de entorno de web (web.tf); cambiar de proveedor es cambiar
# `assistant_provider` (research D-01).

# Contadores atómicos por visitante y del sitio, con TTL (research D-06).
resource "aws_dynamodb_table" "assistant_limits" {
  #checkov:skip=CKV_AWS_119:Cifrado con la clave propia de AWS; una CMK cuesta US$1 al mes.
  #checkov:skip=CKV_AWS_28:Sin recuperación a un punto en el tiempo: contadores que vencen en horas.
  name                        = "${var.project}-assistant-limits"
  billing_mode                = "PAY_PER_REQUEST"
  hash_key                    = "pk"
  deletion_protection_enabled = false

  attribute {
    name = "pk"
    type = "S"
  }

  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }
}

# Token de Workers AI (solo «Workers AI: Read y Edit»). Llega por TF_VAR_workers_ai_token desde una variable de
# usuario, nunca por archivo ni por el repositorio. Mientras no hay token, el valor de relleno deja el asistente
# «no disponible». Terraform no lo sobrescribe en applies posteriores: para cambiarlo, usar
# `-replace=aws_ssm_parameter.workers_ai_token` con la variable puesta.
resource "aws_ssm_parameter" "workers_ai_token" {
  #checkov:skip=CKV_AWS_337:Cifrado con la clave administrada aws/ssm; una CMK cuesta US$1 al mes.
  name        = "/${var.project}/web/workers-ai-token"
  description = "Token de Workers AI del asistente de viaje (spec 012)"
  type        = "SecureString"
  value       = var.workers_ai_token == "" ? "sin-token" : var.workers_ai_token

  lifecycle {
    ignore_changes = [value]
  }
}

locals {
  # Inferencia entre regiones de Nova 2 Lite: el perfil de us-east-2 enruta a estas tres regiones.
  nova_regions = ["us-east-1", "us-east-2", "us-west-2"]
}

data "aws_iam_policy_document" "assistant" {
  statement {
    sid       = "AssistantLimits"
    actions   = ["dynamodb:UpdateItem"]
    resources = [aws_dynamodb_table.assistant_limits.arn]
  }

  statement {
    sid       = "ReadAssistantToken"
    actions   = ["ssm:GetParameters"]
    resources = [aws_ssm_parameter.workers_ai_token.arn]
  }

  statement {
    sid       = "DecryptAssistantToken"
    actions   = ["kms:Decrypt"]
    resources = [data.aws_kms_alias.ssm.target_key_arn]
    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["ssm.${var.region}.amazonaws.com"]
    }
  }

  # Solo se usa si `assistant_provider = "bedrock"` y AWS aprueba la cuota (research D-03).
  statement {
    sid     = "InvokeNova2Lite"
    actions = ["bedrock:InvokeModelWithResponseStream"]
    resources = concat(
      ["arn:aws:bedrock:${var.region}:${data.aws_caller_identity.current.account_id}:inference-profile/us.amazon.nova-2-lite-v1:0"],
      [for region in local.nova_regions : "arn:aws:bedrock:${region}::foundation-model/amazon.nova-2-lite-v1:0"],
    )
  }
}

resource "aws_iam_role_policy" "web_assistant" {
  name   = "assistant"
  role   = module.web.role_name
  policy = data.aws_iam_policy_document.assistant.json
}

output "assistant_limits_table" {
  description = "Tabla de los contadores del asistente."
  value       = aws_dynamodb_table.assistant_limits.name
}
