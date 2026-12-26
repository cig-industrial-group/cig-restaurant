#!/usr/bin/env bash
# /**
#  * CIG RESTAURANT - Sistema de Gestión Integral
#  * Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.
#  * Ubicación: Tijuana, Baja California, México.
#  * Contacto: caballeroemanuel966@gmail.com | emmanuel@emmanuel-mx.com
#  *
#  * ADVERTENCIA LEGAL DE PROPIEDAD EXCLUSIVA:
#  * El uso de la denominación "CIG" o cualquier mención a esta organización no figura en una cesión directa de derechos.
#  * Emmanuel Caballero De La Rosa es el único y absoluto propietario de todos los derechos de autor, propiedad intelectual
#  * y activos derivados de este sistema. Cualquier transferencia solo es posible mediante procesos legales aplicables.
#  * El uso, copia, modificación o distribución no autorizada está estrictamente prohibida.
#  *
#  * @version 0.0.2-BETA
#  */

# Genera un certificado TLS autofirmado para la instalación actual.
#
# No se presupone localhost, una dirección IP ni un dominio. El operador debe
# declarar los identificadores reales con los que los clientes accederán:
#
#   TLS_DNS_NAMES="pos.example.internal" ./ssl/gen-cert.sh
#   TLS_IP_ADDRESSES="192.0.2.10" ./ssl/gen-cert.sh
#   TLS_DNS_NAMES="pos.example.internal,restaurant.example.com" \
#     TLS_IP_ADDRESSES="192.0.2.10" ./ssl/gen-cert.sh
#
# Variables opcionales:
#   TLS_COMMON_NAME  Nombre común (por defecto, primer DNS SAN o etiqueta neutra si solo hay IP).
#   TLS_DAYS         Vigencia en días (por defecto 365; máximo 3650).
#   FORCE_RENEW      true para reemplazar explícitamente un certificado existente.
#
# Los archivos se guardan en frontend/ssl, la ruta montada por Docker Compose.
# Para producción pública, se recomienda un certificado emitido por una CA.

set -euo pipefail
umask 077

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CARPETA="$RAIZ/frontend/ssl"

DNS_RAW="${TLS_DNS_NAMES:-}"
IPS_RAW="${TLS_IP_ADDRESSES:-}"
DIAS="${TLS_DAYS:-365}"
COMMON_NAME="${TLS_COMMON_NAME:-}"
FORCE_RENEW="${FORCE_RENEW:-false}"

if ! command -v openssl >/dev/null 2>&1; then
  echo "ERROR: OpenSSL es obligatorio para generar certificados TLS." >&2
  exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: Python 3 es obligatorio para validar los SAN DNS/IP." >&2
  exit 1
fi

if [[ ! "$DIAS" =~ ^[1-9][0-9]{0,3}$ ]] || (( DIAS > 3650 )); then
  echo "ERROR: TLS_DAYS debe ser un entero entre 1 y 3650." >&2
  exit 1
fi

if [[ "$FORCE_RENEW" != "true" && "$FORCE_RENEW" != "false" ]]; then
  echo "ERROR: FORCE_RENEW solo acepta true o false." >&2
  exit 1
fi

mkdir -p "$CARPETA"
chmod 750 "$CARPETA"

CERT="$CARPETA/cert.pem"
KEY="$CARPETA/key.pem"

if [[ -e "$CERT" || -e "$KEY" ]]; then
  if [[ "$FORCE_RENEW" != "true" ]]; then
    echo "ERROR: ya existe un certificado o llave en $CARPETA." >&2
    echo "Para reemplazarlos explícitamente, vuelva a ejecutar con FORCE_RENEW=true." >&2
    exit 1
  fi
  if [[ ! -s "$CERT" || ! -s "$KEY" ]]; then
    echo "ERROR: el certificado/llave existente está incompleto. Revíselo antes de reemplazarlo." >&2
    exit 1
  fi
fi

TEMPORAL="$(mktemp -d "$CARPETA/.tlsgen.XXXXXX")"
trap 'rm -rf "$TEMPORAL"' EXIT
CONFIG="$TEMPORAL/openssl.cnf"

python3 - "$CONFIG" <<'PY'
import ipaddress
import os
import re
import sys

config_path = sys.argv[1]

def split_values(raw: str) -> list[str]:
    return [item.strip() for item in raw.split(",") if item.strip()]

dns_names = split_values(os.environ.get("TLS_DNS_NAMES", ""))
ip_addresses = split_values(os.environ.get("TLS_IP_ADDRESSES", ""))

if not dns_names and not ip_addresses:
    raise SystemExit(
        "ERROR: indique al menos un SAN real mediante TLS_DNS_NAMES y/o "
        "TLS_IP_ADDRESSES. El generador no presupone localhost, IP ni dominio."
    )

label = r"(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)"
dns_pattern = re.compile(rf"^(?:\*\.)?{label}(?:\.{label})*\.?$")
validated_dns = []
for name in dns_names:
    if len(name) > 253 or not dns_pattern.fullmatch(name):
        raise SystemExit(f"ERROR: nombre DNS SAN no válido: {name!r}")
    if name not in validated_dns:
        validated_dns.append(name)

validated_ips = []
for value in ip_addresses:
    try:
        normalized = str(ipaddress.ip_address(value))
    except ValueError:
        raise SystemExit(f"ERROR: dirección IP SAN no válida: {value!r}")
    if normalized not in validated_ips:
        validated_ips.append(normalized)

common_name = os.environ.get("TLS_COMMON_NAME", "").strip()
if not common_name:
    # Las IP se mantienen exclusivamente en SAN. No se fuerza una IP/IPv6
    # como Common Name, y una instalación solo-IP funciona sin configuración extra.
    common_name = validated_dns[0] if validated_dns else "CIG RESTAURANT"
if len(common_name) > 64 or not re.fullmatch(r"[A-Za-z0-9 ._:*+-]{1,64}", common_name):
    raise SystemExit("ERROR: TLS_COMMON_NAME contiene caracteres no admitidos o supera 64 caracteres.")

lines = [
    "[req]",
    "prompt = no",
    "default_md = sha256",
    "distinguished_name = distinguished_name",
    "x509_extensions = server_certificate",
    "",
    "[distinguished_name]",
    f"CN = {common_name}",
    "O = CIG RESTAURANT",
    "",
    "[server_certificate]",
    "basicConstraints = critical,CA:FALSE",
    "keyUsage = critical,digitalSignature,keyEncipherment",
    "extendedKeyUsage = serverAuth",
    "subjectAltName = @subject_alt_names",
    "",
    "[subject_alt_names]",
]
for index, name in enumerate(validated_dns, 1):
    lines.append(f"DNS.{index} = {name}")
for index, address in enumerate(validated_ips, 1):
    lines.append(f"IP.{index} = {address}")

with open(config_path, "w", encoding="utf-8") as stream:
    stream.write("\n".join(lines) + "\n")

print("SAN DNS:", ", ".join(validated_dns) if validated_dns else "(ninguno)")
print("SAN IP:", ", ".join(validated_ips) if validated_ips else "(ninguna)")
print("Nombre común:", common_name)
PY

openssl req -x509 -nodes -newkey rsa:2048 \
  -keyout "$TEMPORAL/key.pem" \
  -out "$TEMPORAL/cert.pem" \
  -days "$DIAS" \
  -config "$CONFIG"

chmod 600 "$TEMPORAL/key.pem"
chmod 644 "$TEMPORAL/cert.pem"

openssl x509 -in "$TEMPORAL/cert.pem" -noout -checkend 0 >/dev/null
cmp \
  <(openssl x509 -pubkey -noout -in "$TEMPORAL/cert.pem") \
  <(openssl pkey -pubout -in "$TEMPORAL/key.pem")

mv -f "$TEMPORAL/cert.pem" "$CERT"
mv -f "$TEMPORAL/key.pem" "$KEY"
chmod 600 "$KEY"
chmod 644 "$CERT"

echo ""
echo "Certificado TLS autofirmado generado correctamente:"
echo "  Certificado: $CERT"
echo "  Llave privada: $KEY"
echo "  Vigencia: $DIAS días"
echo ""
echo "SAN del certificado:"
openssl x509 -in "$CERT" -noout -ext subjectAltName
echo ""
echo "La llave privada no debe compartirse ni incorporarse al repositorio."
echo "Los navegadores advertirán que el certificado es autofirmado hasta que"
echo "se instale como confiable o se sustituya por uno emitido por una CA."
