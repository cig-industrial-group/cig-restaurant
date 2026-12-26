<!--
 * CIG RESTAURANT - Sistema de Gestión Integral
 * Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.
 * Ubicación: Tijuana, Baja California, México.
 * Contacto: caballeroemanuel966@gmail.com | emmanuel@emmanuel-mx.com
 *
 * ADVERTENCIA LEGAL DE PROPIEDAD EXCLUSIVA:
 * El uso de la denominación "CIG" o cualquier mención a esta organización no figura en una cesión directa de derechos.
 * Emmanuel Caballero De La Rosa es el único y absoluto propietario de todos los derechos de autor, propiedad intelectual
 * y activos derivados de este sistema. Cualquier transferencia solo es posible mediante procesos legales aplicables.
 * El uso, copia, modificación o distribución no autorizada está estrictamente prohibida.
 *
 * @version 0.0.2-BETA
-->

# Guía de Instalación y Despliegue - CIG RESTAURANT v0.0.2-BETA

**Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.**

## 1. Requisitos Previos
- Docker y Docker Compose instalados en el servidor.

## 2. Preparación de Archivos
Asegúrese de que todos los archivos del proyecto estén en el directorio principal del servidor.

## 3. Configuración segura de variables de entorno

Copie `.env.example` a `.env` y complete todos los campos requeridos. La plantilla está vacía intencionalmente: no contiene contraseñas ni claves reutilizables.

Genere valores nuevos para cada instalación:

```bash
openssl rand -hex 32   # POSTGRES_PASSWORD (64 caracteres hexadecimales)
openssl rand -hex 32   # JWT_SECRET (64 caracteres hexadecimales)
openssl rand -hex 32   # ADMIN_PASSWORD inicial (64 caracteres hexadecimales)
```

Configure los campos `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` y `JWT_SECRET`. La contraseña PostgreSQL debe coincidir exactamente con la incluida en `DATABASE_URL`; usar una contraseña hexadecimal evita caracteres que requieran codificación URL. Configure también `JWT_EXPIRES_IN` si desea cambiar el valor seguro predeterminado de 8 horas.

Para una base nueva, establezca `ADMIN_EMAIL` y `ADMIN_PASSWORD`. La contraseña inicial debe tener de 16 a 72 bytes UTF-8. No hay usuario ni contraseña predeterminados. Si la base ya contiene un administrador, las credenciales iniciales pueden retirarse de `.env`; el seed comprobará la existencia de un administrador y no cambiará credenciales existentes.

No publique, comparta ni incluya `.env` en Git. Mantenga permisos restrictivos (por ejemplo, `chmod 600 .env`).

## 4. Certificados TLS (obligatorio antes de desplegar)

El frontend se sirve por HTTPS en el puerto 443 con TLS 1.3. Cada instalación debe generar o instalar un certificado cuyos SAN coincidan con los nombres DNS y/o direcciones IP que realmente utilizarán sus clientes.

El generador **no presupone localhost, una IP ni un dominio**. Debe indicarse al menos un identificador real mediante una o ambas variables:

- `TLS_DNS_NAMES`: nombres DNS separados por comas.
- `TLS_IP_ADDRESSES`: direcciones IPv4/IPv6 separadas por comas.

Ejemplos con valores ilustrativos que deben sustituirse por los de la instalación:

```bash
# Instalación accesible mediante un nombre DNS:
TLS_DNS_NAMES="app.example.invalid" ./ssl/gen-cert.sh

# Instalación accesible directamente mediante una IP:
TLS_IP_ADDRESSES="192.0.2.10" ./ssl/gen-cert.sh

# Instalación accesible mediante varios nombres y/o direcciones:
TLS_DNS_NAMES="app.example.invalid,service.example.invalid" \
TLS_IP_ADDRESSES="192.0.2.10,2001:db8::10" \
./ssl/gen-cert.sh
```

Opcionales: `TLS_COMMON_NAME` define el nombre común (por defecto, el primer DNS SAN o una etiqueta descriptiva neutra cuando solo se proporcionan IP); `TLS_DAYS` define la vigencia (365 días por defecto, máximo 3650). El script rechaza la generación si no se proporciona ningún SAN y no reemplaza certificados existentes salvo que se indique explícitamente `FORCE_RENEW=true`.

El script guarda `frontend/ssl/cert.pem` y `frontend/ssl/key.pem`, que son los archivos montados por Docker Compose en Nginx. La llave privada queda con permisos `600` y ambos archivos están excluidos de Git.

El certificado generado es autofirmado: cifra el tráfico, pero los navegadores no lo considerarán confiable hasta que se instale la confianza correspondiente. Para un servicio público, utilice un certificado emitido por una CA reconocida (por ejemplo, Let's Encrypt) y coloque la cadena/certificado y la llave en esas rutas.

## 5. Despliegue con Docker
```bash
sudo docker compose up -d --build
```

El contenedor backend aplica las migraciones pendientes y ejecuta el seed automáticamente antes de iniciar la API. No ejecute comandos de reset ni elimine el volumen de PostgreSQL durante una actualización.

## 7. Verificación
- Interfaz: `https://<nombre-DNS-o-IP-incluido-en-el-SAN>`
- API (a través del proxy Nginx): `https://<nombre-DNS-o-IP-incluido-en-el-SAN>/api`

Sustituya el marcador por uno de los identificadores configurados al generar/instalar el certificado.

El puerto 3000 del backend NO está expuesto al host: solo es alcanzable dentro de la red interna de Docker mediante el reverse proxy de Nginx. HTTP (80) redirige automáticamente a HTTPS.

## 8. Respaldo Automatizado (Recomendado)
```bash
docker exec cig-restaurant-db pg_dump -U [USUARIO] [BASE_DE_DATOS] | gzip > /ruta/respaldo/cig_backup_$(date +\%F).sql.gz
```

---

### Notas adicionales de esta versión (v0.0.2-BETA)

<details>
<summary>Detalles operativos útiles (complemento de esta guía)</summary>

- El proyecto incluye un `.env.example` listo para copiar (`cp .env.example .env`). La contraseña dentro de `DATABASE_URL` debe coincidir con `POSTGRES_PASSWORD` para que el contenedor de PostgreSQL y el backend usen la misma credencial.
- El backend aplica las migraciones y ejecuta el seed de forma automática al iniciar, por lo que el paso 6 es idempotente (puede ejecutarse de nuevo sin riesgo).
- En una base nueva, el seed crea el administrador solo con credenciales fuertes definidas por el operador. No existen cuentas ni contraseñas predeterminadas. La clave de bootstrap se elimina del entorno del proceso API después del seed.
- En todas las instalaciones, el nombre del producto permanece como **CIG RESTAURANT — Sistema de Gestión Integral**. El nombre comercial y el logotipo del establecimiento son campos independientes y permanecen sin definir hasta que el administrador los configure. La zona horaria inicia en UTC y la tasa impositiva no se presupone; debe establecerse conforme a la operación y normativa aplicables.
- TLS: Nginx exige **TLS 1.3** (`ssl_protocols TLSv1.3;`); TLS 1.2/1.1 están prohibidos. `server_name _;` acepta tanto la IP local como el dominio sin cambios.
- Los navegadores mostrarán una advertencia de certificado autofirmado hasta que se instale la confianza correspondiente. El archivo público está en `frontend/ssl/cert.pem`.
- En el paso 8, sustituya `[USUARIO]` por el valor configurado en `POSTGRES_USER` y `[BASE_DE_DATOS]` por el valor configurado en `POSTGRES_DB`.

</details>

---
*Para soporte o consultas legales, contactar a: caballeroemanuel966@gmail.com*
