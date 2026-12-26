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
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { StockListener } from './catalog.listener';
import { ICATALOG_SERVICE } from './icatalog.service';

/**
 * Módulo Catalog: dueño del catálogo y del stock.
 *
 * Exporta el CONTRATO ICatalogService (implementado por CatalogService) para
 * que módulos como Sales lo consuman sin depender de la clase concreta.
 * El StockListener escucha los eventos de dominio de ventas para
 * descontar/restaurar stock de forma desacoplada.
 */
@Module({
  controllers: [CatalogController],
  providers: [
    CatalogService,
    StockListener,
    {
      provide: ICATALOG_SERVICE,
      useExisting: CatalogService,
    },
  ],
  exports: [ICATALOG_SERVICE, CatalogService],
})
export class CatalogModule {}
