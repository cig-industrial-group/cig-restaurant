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
 * @version 1.0.0
-->

# 📦 Guía de Instalación y Despliegue - CIG RESTAURANT v1.0.0

**Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.**

## 1. Requisitos Previos
- Docker y Docker Compose instalados en el servidor.

## 2. Preparación de Archivos
Asegúrese de que todos los archivos del proyecto estén en el directorio principal del servidor.

## 3. Configuración de Variables de Entorno
Cree un archivo `.env` en la raíz del proyecto:
- `DATABASE_URL`: "postgresql://user:password@postgres:5432/cigdb?schema=public"
- `JWT_SECRET`: "tu_clave_secreta_muy_larga_y_aleatoria"

## 4. Despliegue con Docker
```bash
docker-compose up -d --build
```

## 5. Inicialización de la Base de Datos
```bash
docker exec -it cig-restaurant-backend npx prisma migrate deploy
```

## 6. Verificación
- Frontend: http://localhost
- Backend API: http://localhost:3000/api

## 7. Respaldo Automatizado (Recomendado)
```bash
docker exec cig-restaurant-db pg_dump -U [USUARIO] [BASE_DE_DATOS] | gzip > /ruta/respaldo/cig_backup_$(date +\%F).sql.gz
```

---

### Notas adicionales de esta versión (v1.0.0)

<details>
<summary>📖 Detalles operativos útiles (complemento de esta guía)</summary>

- El proyecto incluye un `.env.example` listo para copiar (`cp .env.example .env`). La contraseña dentro de `DATABASE_URL` debe coincidir con `POSTGRES_PASSWORD` para que el contenedor de PostgreSQL y el backend usen la misma credencial.
- El backend aplica las migraciones y ejecuta el seed de forma automática al iniciar, por lo que el paso 5 es idempotente (puede ejecutarse de nuevo sin riesgo).
- El seed crea el usuario administrador inicial con las credenciales definidas en `ADMIN_EMAIL` / `ADMIN_PASSWORD` del archivo `.env` (por defecto `admin@cigrestaurant.local`). Cámbielas tras el primer inicio de sesión.
- El seed también crea la configuración `TIMEZONE` con el valor por defecto `America/Tijuana`; el administrador puede cambiarla desde la sección Configuración de la aplicación.
- En el paso 7, sustituya `[USUARIO]` por el valor de `POSTGRES_USER` (por defecto `cig`) y `[BASE_DE_DATOS]` por `POSTGRES_DB` (por defecto `cigdb`).

</details>

---
*Para soporte o consultas legales, contactar a: caballeroemanuel966@gmail.com*
