/**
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
 */

import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './shared/audit/audit.module';
import { AuditInterceptor } from './shared/audit/audit.interceptor';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { AuthModule } from './auth/auth.module';
import { ConfiguracionModule } from './configuracion/configuracion.module';
import { CatalogModule } from './catalog/catalog.module';
import { SalesModule } from './sales/sales.module';
import { CashManagementModule } from './cash-management/cash-management.module';

/**
 * Raíz del monolito modular.
 *
 * Regla de arquitectura: los módulos de negocio NO se inyectan entre sí sus
 * servicios concretos; se comunican mediante Interfaces de Servicio
 * (contratos, p. ej. ICatalogService, ICashManagementService) o mediante
 * Eventos de Dominio (@nestjs/event-emitter, p. ej. venta.completada).
 * El acceso a datos se centraliza en el PrismaModule global (una única
 * PrismaService compartida; ningún módulo posee "su propia" PrismaService).
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    AuditModule,
    AuthModule,
    ConfiguracionModule,
    CatalogModule,
    SalesModule,
    CashManagementModule,
  ],
  providers: [
    // Orden de los guards: primero autenticación (JWT) y después autorización por rol.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Interceptor global de auditoría: solo actúa en endpoints decorados con @Audit().
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
