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
import { CashManagementController } from './cash-management.controller';
import { CashManagementService } from './cash-management.service';
import { ICASH_MANAGEMENT_SERVICE } from './icash-management.service';

/**
 * Módulo CashManagement: dueño de la caja (aperturas, gastos y cierres).
 *
 * Expone el CONTRATO ICashManagementService (implementado por
 * CashManagementService) para que el módulo Sales conozca la sesión activa
 * sin acoplarse a su implementación.
 */
@Module({
  controllers: [CashManagementController],
  providers: [
    CashManagementService,
    {
      provide: ICASH_MANAGEMENT_SERVICE,
      useExisting: CashManagementService,
    },
  ],
  exports: [ICASH_MANAGEMENT_SERVICE, CashManagementService],
})
export class CashManagementModule {}
