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
 * @version 1.0.0
 */

import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ICATALOG_SERVICE, ICatalogService } from '../catalog/icatalog.service';
import { ICASH_MANAGEMENT_SERVICE, ICashManagementService } from '../cash-management/icash-management.service';
import { CrearPagoDto, CrearVentaDto } from './dto/venta.dto';
import { UsuarioAutenticado } from '../auth/decoradores';
import {
  VENTA_ANULADA_EVENTO,
  VENTA_COMPLETADA_EVENTO,
  VentaAnuladaPayload,
  VentaCompletadaPayload,
} from '../shared/events/eventos-venta';

/**
 * Candado asesor de PostgreSQL (identificador arbitrario y fijo) usado para
 * serializar la asignación de numeroVenta dentro de la transacción de venta.
 * Garantiza que dos ventas concurrentes jamás tomen el mismo número sin
 * depurar el esquema (la columna se mantiene tal como fue diseñada).
 */
const LOCK_NUMERO_VENTA = 918273645;

const INCLUSION_DETALLE = {
  usuario: { select: { nombreCompleto: true } },
  items: {
    include: {
      producto: { select: { nombre: true } },
      variante: { select: { nombre: true } },
      modificadoresAplicados: true,
    },
  },
  pagos: true,
} satisfies Prisma.VentaInclude;

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventos: EventEmitter2,
    @Inject(ICATALOG_SERVICE)
    private readonly catalogo: ICatalogService,
    @Inject(ICASH_MANAGEMENT_SERVICE)
    private readonly caja: ICashManagementService,
  ) {}

  /**
   * POST /ventas — Registro transaccional de una venta.
   *
   * 1. Requiere una sesión de caja abierta (las ventas se vinculan a ella).
   * 2. Valida y congela los items vía el contrato ICatalogService.
   * 3. Calcula el total en MXN; si la moneda es USD convierte con el tipo de
   *    de cambio de la sesión activa (redondeo a 2 decimales, HALF_UP).
   * 4. Valida los pagos: campos obligatorios por método y que la suma sea
   *    EXACTAMENTE igual al monto total (comparación a centavos).
   * 5. Persiste todo (venta + items + modificadores congelados + pagos) en
   *    una única prisma.$transaction.
   * 6. Tras confirmar, emite VENTA_COMPLETADA_EVENTO (el módulo Catalog
   *    descontará stock al escucharlo).
   */
  async crear(dto: CrearVentaDto, usuario: UsuarioAutenticado) {
    const sesion = await this.caja.getSesionActiva();
    if (!sesion) {
      throw new BadRequestException(
        'No hay una sesión de caja abierta. Abra la caja antes de registrar ventas.',
      );
    }

    const items = await this.catalogo.resolverItemsVenta(dto.items);
    if (items.length === 0) {
      throw new BadRequestException('La venta no contiene productos.');
    }

    let totalMXN = new Prisma.Decimal(0);
    for (const item of items) {
      totalMXN = totalMXN.plus(item.subtotal);
    }
    totalMXN = totalMXN.toDecimalPlaces(2);

    let montoTotal = totalMXN;
    let tipoCambio: Prisma.Decimal | null = null;
    if (dto.moneda === 'USD') {
      const tc = sesion.tipoCambioDia;
      if (!tc.gt(0)) {
        throw new BadRequestException(
          'El tipo de cambio de la sesión de caja no es válido; actualícelo abriendo caja de nuevo.',
        );
      }
<<<<<<< Updated upstream
      tipoCambio = tc;
      montoTotal = totalMXN.div(tc).toDecimalPlaces(2);
=======

      const items = await this.catalogo.resolverItemsVenta(dto.items);
      if (items.length === 0) {
        throw new BadRequestException('La venta no contiene productos.');
      }

      let totalMXN = new Prisma.Decimal(0);
      for (const item of items) {
        totalMXN = totalMXN.plus(item.subtotal);
      }
      totalMXN = totalMXN.toDecimalPlaces(2);

      let montoTotal = totalMXN;
      let tipoCambioVenta: Prisma.Decimal | null = null;
      if (dto.moneda === 'USD') {
        tipoCambioVenta = tipoCambio;
        montoTotal = totalMXN.div(tipoCambio).toDecimalPlaces(2);
      }

      const pagos = this.normalizarYPagos(dto.pagos);
      this.validarPagos(pagos, montoTotal, dto.moneda, tipoCambio);

      const venta = await this.prisma.$transaction(async (tx) => {
        // Serializa la numeración: evita duplicar numeroVenta entre cajeros concurrentes.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(${LOCK_NUMERO_VENTA}::bigint)::text AS lock_result`;
        const maximo = await tx.venta.aggregate({ _max: { numeroVenta: true } });
        const numeroVenta = (maximo._max.numeroVenta ?? 0) + 1;

        return tx.venta.create({
          data: {
            numeroVenta,
            usuarioId: usuario.id,
            cierreCajaId: sesion.id,
            montoTotal,
            moneda: dto.moneda,
            tipoCambio: tipoCambioVenta,
            estado: 'COMPLETADA',
            items: {
              create: items.map((item) => ({
                productoId: item.productoId,
                varianteId: item.varianteId,
                cantidad: item.cantidad,
                precioUnitarioCongelado: item.precioUnitario,
                subtotal: item.subtotal,
                notas: item.notas,
                modificadoresAplicados: {
                  create: item.modificadores.map((mod) => ({
                    modificadorIdOriginal: mod.id,
                    nombreModificadorCopia: mod.nombre,
                    precioCobradoCopia: mod.precioAdicional,
                  })),
                },
              })),
            },
            pagos: {
              create: pagos.map((pago) => ({
                metodo: pago.metodo,
                moneda: pago.moneda,
                montoPagado: pago.montoPagado,
                montoRecibido: pago.montoRecibido,
                cambio: pago.cambio,
                codigoAutorizacion: pago.codigoAutorizacion,
                folioOperacion: pago.folioOperacion,
              })),
            },
          },
          include: INCLUSION_DETALLE,
        });
      });

      const payload: VentaCompletadaPayload = {
        ventaId: venta.id,
        numeroVenta: venta.numeroVenta,
        items: venta.items.map((item) => ({
          productoId: item.productoId,
          varianteId: item.varianteId,
          cantidad: item.cantidad,
        })),
      };
      this.eventos.emit(VENTA_COMPLETADA_EVENTO, payload);

      return venta;
    } catch (error) {
      throw this.traducirErrorVenta(error);
>>>>>>> Stashed changes
    }

    this.validarPagos(dto.pagos, montoTotal);

    const venta = await this.prisma.$transaction(async (tx) => {
      // Serializa la numeración: evita duplicar numeroVenta entre cajeros concurrentes.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${LOCK_NUMERO_VENTA}::bigint)`;
      const maximo = await tx.venta.aggregate({ _max: { numeroVenta: true } });
      const numeroVenta = (maximo._max.numeroVenta ?? 0) + 1;

      return tx.venta.create({
        data: {
          numeroVenta,
          usuarioId: usuario.id,
          cierreCajaId: sesion.id,
          montoTotal,
          moneda: dto.moneda,
          tipoCambio,
          estado: 'COMPLETADA',
          items: {
            create: items.map((item) => ({
              productoId: item.productoId,
              varianteId: item.varianteId,
              cantidad: item.cantidad,
              precioUnitarioCongelado: item.precioUnitario,
              subtotal: item.subtotal,
              notas: item.notas,
              modificadoresAplicados: {
                create: item.modificadores.map((mod) => ({
                  modificadorIdOriginal: mod.id,
                  nombreModificadorCopia: mod.nombre,
                  precioCobradoCopia: mod.precioAdicional,
                })),
              },
            })),
          },
          pagos: {
            create: dto.pagos.map((pago) => ({
              metodo: pago.metodo,
              montoPagado: new Prisma.Decimal(pago.monto),
              codigoAutorizacion: pago.metodo === 'TARJETA' ? (pago.codigoAutorizacion ?? null) : null,
              folioOperacion: pago.metodo === 'TRANSFERENCIA' ? (pago.folioOperacion ?? null) : null,
            })),
          },
        },
        include: INCLUSION_DETALLE,
      });
    });

    const payload: VentaCompletadaPayload = {
      ventaId: venta.id,
      numeroVenta: venta.numeroVenta,
      items: venta.items.map((item) => ({
        productoId: item.productoId,
        varianteId: item.varianteId,
        cantidad: item.cantidad,
      })),
    };
    this.eventos.emit(VENTA_COMPLETADA_EVENTO, payload);

    return venta;
  }

  /**
   * POST /ventas/:id/anular — Requiere rol GERENTE o ADMIN (guard en controller).
   *
   * - La venta pasa a estado ANULADA (no se borra: integridad histórica).
   * - Se emite VENTA_VOIDED para que Catalog restaure el stock.
   * - No se permite anular ventas de una caja ya cerrada (rompería la
   *   conciliación persistida del cierre).
   */
  async anular(id: string, _usuario: UsuarioAutenticado) {
    const venta = await this.prisma.venta.findUnique({
      where: { id },
      include: { items: true, cierreCaja: true },
    });
    if (!venta) {
      throw new NotFoundException('La venta indicada no existe.');
    }
    if (venta.estado === 'ANULADA') {
      throw new ConflictException('La venta ya está anulada.');
    }
    if (venta.cierreCaja?.fechaCierre) {
      throw new ConflictException(
        'No se puede anular una venta de una sesión de caja ya cerrada (rompería la conciliación).',
      );
    }

    const anulada = await this.prisma.venta.update({
      where: { id },
      data: { estado: 'ANULADA' },
      include: INCLUSION_DETALLE,
    });

    const payload: VentaAnuladaPayload = {
      ventaId: venta.id,
      numeroVenta: venta.numeroVenta,
      items: venta.items.map((item) => ({
        productoId: item.productoId,
        varianteId: item.varianteId,
        cantidad: item.cantidad,
      })),
    };
    this.eventos.emit(VENTA_ANULADA_EVENTO, payload);

    return anulada;
  }

  /** Historial de ventas con filtro opcional por estado. */
  async listar(estado?: string, limite = 100) {
    const where: Prisma.VentaWhereInput = {};
    if (estado) {
      if (estado !== 'COMPLETADA' && estado !== 'ANULADA') {
        throw new BadRequestException("El estado debe ser 'COMPLETADA' o 'ANULADA'.");
      }
      where.estado = estado;
    }
    const tomar = Math.min(Math.max(Number(limite) || 100, 1), 500);

    const [ventas, total] = await Promise.all([
      this.prisma.venta.findMany({
        where,
        orderBy: { fechaHora: 'desc' },
        take: tomar,
        include: INCLUSION_DETALLE,
      }),
      this.prisma.venta.count({ where }),
    ]);
    return { ventas, total };
  }

  async detalle(id: string) {
    const venta = await this.prisma.venta.findUnique({
      where: { id },
      include: INCLUSION_DETALLE,
    });
    if (!venta) {
      throw new NotFoundException('La venta indicada no existe.');
    }
    return venta;
  }

  /**
   * Reglas de pago:
   *  - Cada pago > 0.
   *  - TARJETA exige codigoAutorizacion; TRANSFERENCIA exige folioOperacion.
   *  - SUM(pagos.montoPagado) === venta.montoTotal, exactamente a centavos.
   */
  private validarPagos(pagos: CrearPagoDto[], montoTotal: Prisma.Decimal): void {
    let suma = new Prisma.Decimal(0);
    for (const pago of pagos) {
      const monto = new Prisma.Decimal(pago.monto);
      if (monto.lte(0)) {
        throw new BadRequestException('Cada pago debe ser mayor a cero.');
      }
      if (pago.metodo === 'TARJETA' && !pago.codigoAutorizacion?.trim()) {
        throw new BadRequestException(
          'Los pagos con TARJETA requieren el código de autorización.',
        );
      }
      if (pago.metodo === 'TRANSFERENCIA' && !pago.folioOperacion?.trim()) {
        throw new BadRequestException(
          'Los pagos por TRANSFERENCIA requieren el folio de operación.',
        );
      }
      suma = suma.plus(monto);
    }
    suma = suma.toDecimalPlaces(2);

    // Comparación exacta a centavos: evita falsos positivos por redondeo binario.
    const sumaCentavos = suma.times(100).toDecimalPlaces(0);
    const totalCentavos = montoTotal.times(100).toDecimalPlaces(0);
    if (!sumaCentavos.eq(totalCentavos)) {
      throw new BadRequestException(
        `La suma de los pagos ($${suma.toFixed(2)}) debe ser exactamente igual al monto total ($${montoTotal.toFixed(2)}).`,
      );
    }
  }
}
