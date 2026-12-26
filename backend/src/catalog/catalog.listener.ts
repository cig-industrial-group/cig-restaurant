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

import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import {
  MovimientoStockItem,
  VENTA_ANULADA_EVENTO,
  VENTA_COMPLETADA_EVENTO,
  VentaAnuladaPayload,
  VentaCompletadaPayload,
} from '../shared/events/eventos-venta';

/**
 * Manejador de eventos de stock del módulo Catalog.
 *
 * - SALE COMPLETED → descuenta stock (del producto o de la variante).
 * - SALE VOIDED   → restaura el stock descontado.
 *
 * Los movimientos se agrupan en UNA transacción por evento. Si el
 * movimiento falla se registra el error en el log (la venta ya quedó
 * persistida y es la fuente de la verdad para conciliar inventario).
 */
@Injectable()
export class StockListener {
  private readonly logger = new Logger(StockListener.name);

  constructor(private readonly prisma: PrismaService) {}

  @OnEvent(VENTA_COMPLETADA_EVENTO)
  async alCompletarVenta(payload: VentaCompletadaPayload): Promise<void> {
    await this.ajustarStock(payload, 'decrement');
  }

  @OnEvent(VENTA_ANULADA_EVENTO)
  async alAnularVenta(payload: VentaAnuladaPayload): Promise<void> {
    await this.ajustarStock(payload, 'increment');
  }

  private async ajustarStock(
    payload: { ventaId: string; numeroVenta: number; items: MovimientoStockItem[] },
    direccion: 'decrement' | 'increment',
  ): Promise<void> {
    try {
      await this.prisma.$transaction(
        payload.items.map((item) => {
          const operacion = direccion === 'decrement' ? { decrement: item.cantidad } : { increment: item.cantidad };
          return item.varianteId
            ? this.prisma.variante.update({
                where: { id: item.varianteId },
                data: { stockEspecifico: operacion },
              })
            : this.prisma.producto.update({
                where: { id: item.productoId },
                data: { stockGeneral: operacion },
              });
        }),
      );
      this.logger.log(
        `Stock ${direccion === 'decrement' ? 'descontado' : 'restaurado'} por la venta #${payload.numeroVenta} (${payload.items.length} item(s)).`,
      );
    } catch (error: unknown) {
      this.logger.error(
        `Fallo al ajustar stock de la venta #${payload.numeroVenta} (${direccion}): ${
          error instanceof Error ? error.message : String(error)
        }. Revise el inventario manualmente.`,
      );
    }
  }
}
