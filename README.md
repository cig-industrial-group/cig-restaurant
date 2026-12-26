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

# 🍽️ CIG RESTAURANT — Sistema de Gestión Integral (v1.0.0)

**Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.**
**Ubicación: Tijuana, Baja California, México.**

Sistema de punto de venta y gestión para restaurante: POS con variantes y modificadores, ventas en MXN/USD, control de caja con conciliación y autorización de gerencia, catálogo, auditoría de acciones y roles.

> Para instalar y desplegar, siga la [Guía de Instalación](INSTALLATION.md).

---

## Stack

| Capa | Tecnologías |
| --- | --- |
| Backend | NestJS 10, TypeScript, Prisma ORM, PostgreSQL 16, `@nestjs/event-emitter`, `bcrypt`, JWT (Passport), `class-validator` |
| Frontend | React 18, Vite 5, TypeScript, Tailwind CSS 3, `@tanstack/react-query` 5, `zustand`, `react-router-dom` 6, `axios`, `dayjs` (utc + timezone) |
| Infraestructura | Docker, Docker Compose (`postgres`, `backend`, `frontend` con Nginx) |

La versión global del sistema (`1.0.0`) se define **únicamente** en el `package.json` de la raíz.

## Arquitectura (monolito modular)

Los módulos de negocio se comunican **solo** mediante Interfaces de Servicio (contratos) y Eventos de Dominio:

```
backend/src/
├── main.ts                  # Bootstrap: prefijo /api, ValidationPipe global
├── app.module.ts            # Guards globales (JWT → Roles) + interceptor de auditoría
├── prisma/                  # PrismaService ÚNICA y global (acceso a datos)
├── shared/
│   ├── audit/               # @Audit(accion) + interceptor global → RegistroAuditoria
│   ├── events/              # Eventos de dominio: cig.venta.completada / cig.venta.anulada
│   └── validators.ts        # Validador de montos monetarios (string, 2 decimales)
├── auth/                    # JWT, roles (ADMIN/GERENTE/CAJERO/COCINA), usuarios
├── configuracion/           # Clave TIMEZONE + endpoint público de arranque
├── catalog/                 # Categorías, productos, variantes, modificadores, stock
│                             #   → expone el contrato ICatalogService
│                             #   → StockListener escucha eventos de venta (descontar/restaurar)
├── sales/                   # Venta transaccional: congela precios, valida pagos, emite eventos
└── cash-management/         # Apertura, gastos y cierre de caja
                              #   → expone el contrato ICashManagementService
```

- **Sales → Catalog** por `ICatalogService`: validación de stock y reglas de grupos al vender, y congelado de precios (base + variante + modificadores).
- **Sales → CashManagement** por `ICashManagementService`: sesión de caja activa (tipo de cambio del día y cierre al que se vincula la venta).
- **Stock**: `SaleCompletedEvent` lo descuenta y `SaleVoidedEvent` lo restaura (listener del módulo Catalog, en una transacción por evento).
- **Auditoría**: el decorador `@Audit('ACCION', 'ENTIDAD')` + interceptor global capturan estado anterior/nuevo y los escriben en `RegistroAuditoria`, saneando contraseñas/tokens.

## Reglas de negocio implementadas

1. **Venta (`POST /api/ventas`)**: exige caja abierta; resuelve y congela precios vía contrato; si la moneda es USD convierte con el tipo de cambio de la sesión (Decimal, redondeo HALF_UP); valida `codigoAutorizacion` (TARJETA) y `folioOperacion` (TRANSFERENCIA); exige `SUM(pagos) === montoTotal` **exacto a centavos** (máx. 3 pagos); persiste venta + items + modificadores congelados + pagos en **una sola `prisma.$transaction`**. El `numeroVenta` se asigna con candado asesor de PostgreSQL (`pg_advisory_xact_lock`) para que dos cajeros simultáneos nunca dupliquen el folio, respetando el esquema tal cual.
2. **Anulación (`POST /api/ventas/:id/anular`)**: solo GERENTE/ADMIN; marca `ANULADA` (nunca borra) y emite evento que restaura stock. No se permite anular ventas de una caja ya cerrada (protege la conciliación).
<<<<<<< Updated upstream
3. **Cierre (`POST /api/caja/cierre`)**: `efectivoEsperado = apertura + totalVentasEfectivo − totalGastos` y `diferencia = efectivoReal − esperado`, por moneda; si `ABS(diferencia) > ABS(esperado) × 1%` en cualquier moneda exige la contraseña de un GERENTE/ADMIN activo (comparación bcrypt). Los gastos en USD sí se descuentan del esperado USD al calcular el cierre (el esquema solo persiste `totalGastosMXN`; los totales USD se calculan al vuelo desde `GastoOperativo`).
4. **Zona horaria**: la base de datos y el servidor operan en su zona por defecto (UTC). La entidad `Configuracion` (clave `TIMEZONE`, por defecto `America/Tijuana`) la define y el frontend la consulta al iniciar (`dayjs.tz`) para **formatear** todas las fechas mostradas; el almacenamiento nunca se altera.
5. **Catálogo**: soft-delete (`activo = false`) para categorías y productos; los precios de la venta se congelan en `ItemVenta`/`ModificadorAplicadoVenta` para inmutabilidad histórica.
=======
3. **Cierre (`POST /api/caja/cierre`)**: `efectivoEsperado = apertura + totalVentasEfectivo − totalGastos` y `diferencia = efectivoReal − esperado`, por moneda; si `ABS(diferencia) > ABS(esperado) × 1%` en cualquier moneda exige la contraseña de un GERENTE/ADMIN activo (comparación bcrypt). Los pagos en efectivo se acumulan en la divisa de cada pago. Los gastos en USD sí se descuentan del esperado USD al calcular el cierre (el esquema solo persiste `totalGastosMXN`; los totales USD se calculan al vuelo desde `GastoOperativo`).
4. **Zona horaria**: la base de datos almacena marcas de tiempo sin alterarlas por la configuración de presentación. La entidad `Configuracion` (clave `TIMEZONE`, por defecto neutral `UTC` en instalaciones nuevas) permite definir la zona de la instalación; el frontend la consulta al iniciar (`dayjs.tz`) para **formatear** fechas y horas.
5. **Ajustes de la instalación (clave-valor)**: además de `TIMEZONE`, la entidad `Configuracion` almacena `BUSINESS_NAME`, `BUSINESS_LOGO_URL`, `TAX_RATE`, `DEFAULT_CURRENCY`, `RECEIPT_FOOTER` y `LOW_STOCK_THRESHOLD`. El nombre comercial, el logotipo y la tasa impositiva no se presuponen en instalaciones nuevas; el administrador los configura desde Configuración General. La configuración pública `/api/configuracion/publica` solo expone datos de presentación y operación, nunca secretos.
6. **Catálogo**: soft-delete (`activo = false`) para categorías y productos; los precios de la venta se congelan en `ItemVenta`/`ModificadorAplicadoVenta` para inmutabilidad histórica.
>>>>>>> Stashed changes

## Alcance de despliegue y configuración

- La identidad del producto es **CIG RESTAURANT — Sistema de Gestión Integral** y permanece fija en todas las instalaciones; no depende de la configuración comercial.
- El nombre comercial y el logotipo de cada establecimiento son datos configurables e independientes de la marca del sistema. Mientras no se configuren, la interfaz conserva la identidad **CIG RESTAURANT**.
- Las instalaciones nuevas usan `UTC` como zona horaria inicial. El operador debe establecer la zona correspondiente a su operación.
- La tasa impositiva queda sin configurar en instalaciones nuevas; debe definirse conforme a la normativa aplicable antes de utilizar procesos fiscales.
- El modelo financiero actual admite MXN y USD y conserva campos base denominados en MXN. No debe interpretarse como soporte universal de todas las divisas.
- La tabla `Configuracion` tiene claves únicas globales y el esquema actual no incorpora `tenant_id` ni aislamiento de datos por empresa. El despliegue soportado para distintos negocios es una instalación/base de datos separada por negocio. No comparta una base de datos entre empresas hasta implementar y auditar aislamiento multiempresa completo.

## Seguridad de configuración

- No existen credenciales predeterminadas. En una base nueva, el seed exige `ADMIN_EMAIL` y `ADMIN_PASSWORD`; la contraseña inicial debe tener entre 16 y 72 bytes UTF-8.
- `JWT_SECRET` es obligatorio y debe tener al menos 32 bytes aleatorios. Genere secretos con `openssl rand -hex 32`.
- PostgreSQL y Compose no tienen contraseñas de respaldo. `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` y `JWT_SECRET` deben configurarse expresamente.
- La contraseña de bootstrap se elimina del entorno del proceso API después del seed. Una vez creada la cuenta administradora puede retirarse `ADMIN_EMAIL` y `ADMIN_PASSWORD` del archivo `.env`; el seed verifica que ya exista un administrador.
- Se mantienen TLS 1.3 obligatorio, el backend sin puerto publicado, validación global de DTO, JWT, roles, auditoría y hashing bcrypt con el costo ya establecido.

## Roles

| Capacidad | ADMIN | GERENTE | CAJERO | COCINA |
| --- | --- | --- | --- | --- |
| Vender (POS) | ✅ | ✅ | ✅ | — |
| Anular ventas | ✅ | ✅ | — | — |
| Caja (apertura/gasto/cierre) | ✅ | ✅ | ✅ | — |
| Catálogo (crear/editar/soft-delete) | ✅ | ✅ | — | — |
| Usuarios y configuración | ✅ | — | — | — |
| Consultar ventas | ✅ | ✅ | ✅ | ✅ |

## Estructura del repositorio

```
.
├── package.json            # Versión global 1.0.0 (única fuente de la versión)
├── docker-compose.yml      # postgres + backend + frontend(nginx)
├── .env.example            # Plantilla de variables de entorno
├── INSTALLATION.md         # Guía oficial de despliegue
<<<<<<< Updated upstream
=======
├── ssl/                    # Generador TLS configurable por SAN DNS/IP
>>>>>>> Stashed changes
├── backend/
│   ├── Dockerfile          # build (nest build) → runtime (migrate + seed + start)
│   ├── prisma/
│   │   ├── schema.prisma   # Esquema completo (13 modelos + 4 enums)
│   │   └── migrations/     # Migración inicial (prisma migrate deploy)
│   └── src/                # Módulos NestJS (ver Arquitectura)
└── frontend/
    ├── Dockerfile          # build (vite) → nginx
    ├── nginx/              # SPA + proxy /api → backend:3000
    └── src/
        ├── api/            # Cliente axios + servicios por módulo
        ├── stores/         # zustand: sesión, carrito del POS, notificaciones
        ├── lib/            # dinero (centavos), fecha (dayjs.tz), errores
        ├── components/     # Layout, Modal, Toaster, guards, formularios POS/catálogo
        └── pages/          # Login, POS, Ventas, Caja, Catálogo, Usuarios, Configuración
```

## Desarrollo local (sin Docker)

1. Backend: una PostgreSQL accesible; en `backend/` ajuste `DATABASE_URL` (host `localhost`), luego `npm install`, `npx prisma migrate deploy`, `node dist/seed.js` (tras `npm run build`) o `npm run start:dev`.
2. Frontend: en `frontend/`, `npm install` y `npm run dev` (Vite en :5173 con proxy `/api` → `localhost:3000`).

## Notas de la versión

<<<<<<< Updated upstream
- Los montos viajan como **strings con 2 decimales** y se operan con `Decimal` (backend) y centavos enteros (frontend) para eliminar errores de redondeo binario.
- `Vista Ventas` muestra el historial con detalle de items congelados y pagos; la anulación pide confirmación.
- El seed es idempotente: crear el ADMIN inicial (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) y verificar `TIMEZONE`.
=======
- El servicio `backend` **no expone el puerto 3000 al host**: solo es alcanzable dentro de la red interna de Docker (`red-interna`). El único puerto publicado es `443` en el servicio `frontend` (Nginx).
- Nginx termina TLS con **TLS 1.3 obligatorio** (`ssl_protocols TLSv1.3;`). Las suites TLS 1.3 se configuran mediante `ssl_conf_command Ciphersuites` con `TLS_AES_256_GCM_SHA384`, `TLS_CHACHA20_POLY1305_SHA256` y `TLS_AES_128_GCM_SHA256`.
- `server_name _;` permite que Nginx atienda los nombres/identificadores de la instalación; el certificado debe incluir en SAN cada DNS o IP utilizado por los clientes. No se presupone un dominio ni una dirección IP.
- El proxy `location /api/` inyecta `X-Real-IP`, `X-Forwarded-For` y `X-Forwarded-Proto` hacia `http://backend:3000/`.
- El frontend llama a la API con **rutas relativas** (`/api/...`), por lo que funciona igual por IP o dominio detrás del proxy.
- El generador `./ssl/gen-cert.sh` requiere `TLS_DNS_NAMES` y/o `TLS_IP_ADDRESSES` con los identificadores reales de la instalación; no contiene valores predeterminados para localhost, IP o dominio. Escribe `cert.pem` y `key.pem` en `./frontend/ssl`, ruta montada por Compose. Para producción pública, utilice certificados emitidos por una CA reconocida.

## Notas de la versión v0.0.2-BETA

- **Divisa independiente por pago**: cada fila del modal de cobro elige MXN o USD; el backend convierte cada pago con el tipo de cambio del cierre activo y valida que la suma convertida sea exactamente el total.
- **Cálculo de cambio**: campo "Monto recibido" por pago en efectivo; el cambio se calcula en el backend (`cambio = montoRecibido - montoPagado`) y se muestra en tiempo real en el modal.
- **Manejo de errores de venta**: la transacción de `POST /api/ventas` está envuelta en `try/catch`; los errores de Prisma (restricciones nulas, tipos, unicidad) se devuelven como HTTP 400 con mensajes descriptivos; prohibidos los 500 genéricos.
- **UI modernizada**: paleta profesional slate (`bg-slate-50`, superficies `bg-white`, bordes `border-slate-200`), `rounded-lg`, `shadow-sm`, espaciado generoso e iconografía **lucide-react** consistente (`h-5 w-5`). Sin emojis en toda la interfaz y documentación.
- **Configuración General**: vista de administración con las 6 claves del negocio (nombre, logo, impuestos, divisa, pie de ticket, umbral de stock bajo).
- Los montos viajan como **strings con 2 decimales** y se operan con `Decimal` (backend) y centavos enteros (frontend) para eliminar errores de redondeo binario.
- `Vista Ventas` muestra el historial con detalle de items congelados y pagos (con divisa y cambio); la anulación pide confirmación.
- El seed es idempotente: crea el ADMIN inicial únicamente con credenciales proporcionadas por el operador; no genera cuentas ni contraseñas por defecto. Verifica `TIMEZONE` y los ajustes sin sobrescribir registros existentes.
>>>>>>> Stashed changes

---
*Para soporte o consultas legales, contactar a: caballeroemanuel966@gmail.com*
