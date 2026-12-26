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
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';
import { CatalogModule } from '../catalog/catalog.module';
import { CashManagementModule } from '../cash-management/cash-management.module';

/**
 * Módulo Sales: dueño de ventas, items y pagos.
 *
 * Se apoya en módulos externos SOLO a través de sus contratos:
 *  - CatalogModule       → ICatalogService (validación/congelado al vender).
 *  - CashManagementModule→ ICashManagementService (sesión de caja activa).
 * Comunica los cambios de stock mediante eventos de dominio.
 */
@Module({
  imports: [CatalogModule, CashManagementModule],
  controllers: [SalesController],
  providers: [SalesService],
  exports: [SalesService],
})
export class SalesModule {}
