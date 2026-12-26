# CIG RESTAURANT - Sistema de Gestión Integral
# Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.
# Ubicación: Tijuana, Baja California, México.
# Contacto: caballeroemanuel966@gmail.com | emmanuel@emmanuel-mx.com
#
# ADVERTENCIA LEGAL DE PROPIEDAD EXCLUSIVA:
# El uso de la denominación "CIG" o cualquier mención a esta organización no figura en una cesión directa de derechos.
# Emmanuel Caballero De La Rosa es el único y absoluto propietario de todos los derechos de autor, propiedad intelectual
# y activos derivados de este sistema. Cualquier transferencia solo es posible mediante procesos legales aplicables.
# El uso, copia, modificación o distribución no autorizada está estrictamente prohibida.
#
# @version 0.0.2-BETA

# ------------------------------ Etapa 1: build ------------------------------
FROM node:20-bookworm-slim AS build
WORKDIR /app

# Prisma necesita OpenSSL disponible durante la generación del Query Engine.
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# Dependencias reproducibles a partir del lockfile.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Cliente de Prisma (necesita el esquema antes de generar).
COPY prisma ./prisma
RUN npx prisma generate \
  && test -f node_modules/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node

# Compilación de TypeScript (salida en dist/, incluye el seed).
COPY . .
RUN npm run build

# ------------------------------ Etapa 2: runtime ------------------------------
FROM node:20-bookworm-slim AS runner
WORKDIR /app

# openssl es requerido por los motores de Prisma en imágenes slim.
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production

# node_modules completos (incluye el CLI de prisma, necesario para
# `prisma migrate deploy` al iniciar el contenedor).
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY prisma ./prisma

EXPOSE 3000

# Al iniciar: aplica migraciones pendientes, ejecuta el seed idempotente
# (admin inicial + TIMEZONE) y levanta la API.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/seed.js && unset ADMIN_EMAIL ADMIN_PASSWORD && exec node dist/main.js"]
