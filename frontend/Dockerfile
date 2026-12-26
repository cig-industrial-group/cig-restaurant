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
# @version 1.0.0

# ------------------------------ Etapa 1: build ------------------------------
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Verificación de tipos + bundle de producción.
RUN npm run build

# ------------------------------ Etapa 2: runtime ------------------------------
FROM nginx:1.27-alpine

# Configuración de Nginx: SPA + proxy /api hacia el backend.
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
