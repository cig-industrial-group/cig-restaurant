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
3. **Cierre (`POST /api/caja/cierre`)**: `efectivoEsperado = apertura + totalVentasEfectivo − totalGastos` y `diferencia = efectivoReal − esperado`, por moneda; si `ABS(diferencia) > ABS(esperado) × 1%` en cualquier moneda exige la contraseña de un GERENTE/ADMIN activo (comparación bcrypt). Los gastos en USD sí se descuentan del esperado USD al calcular el cierre (el esquema solo persiste `totalGastosMXN`; los totales USD se calculan al vuelo desde `GastoOperativo`).
4. **Zona horaria**: la base de datos y el servidor operan en su zona por defecto (UTC). La entidad `Configuracion` (clave `TIMEZONE`, por defecto `America/Tijuana`) la define y el frontend la consulta al iniciar (`dayjs.tz`) para **formatear** todas las fechas mostradas; el almacenamiento nunca se altera.
5. **Catálogo**: soft-delete (`activo = false`) para categorías y productos; los precios de la venta se congelan en `ItemVenta`/`ModificadorAplicadoVenta` para inmutabilidad histórica.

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

- Los montos viajan como **strings con 2 decimales** y se operan con `Decimal` (backend) y centavos enteros (frontend) para eliminar errores de redondeo binario.
- `Vista Ventas` muestra el historial con detalle de items congelados y pagos; la anulación pide confirmación.
- El seed es idempotente: crear el ADMIN inicial (`ADMIN_EMAIL`/`ADMIN_PASSWORD`) y verificar `TIMEZONE`.

---
*Para soporte o consultas legales, contactar a: caballeroemanuel966@gmail.com*
