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

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';import { EventEmitter2 } from '@nestjs/event-emitter';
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

/** Pago normalizado para persistencia: montos en la divisa del pago + cambio. */
interface PagoNormalizado {
  metodo: CrearPagoDto['metodo'];
  moneda: CrearPagoDto['moneda'];
  montoPagado: Prisma.Decimal;
  montoRecibido: Prisma.Decimal;
  cambio: Prisma.Decimal;
  codigoAutorizacion: string | null;
  folioOperacion: string | null;
}

@Injectable()
export class SalesService {
  private readonly logger = new Logger(SalesService.name);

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
   * 1. Requiere una sesión de caja abierta (las ventas se vinculan a ella y de
   *    ella se toma el `tipoCambioDia` usado para convertir cada pago).
   * 2. Valida y congela los items vía el contrato ICatalogService.
   * 3. Calcula el total en MXN; si la divisa base es USD convierte con el tipo
   *    de cambio de la sesión activa (redondeo a 2 decimales).
   * 4. Punto 1: cada pago declara su propia divisa; se convierte a la divisa
   *    base de la venta con el tipo de cambio del cierre activo y se exige que
   *    la suma de los pagos convertidos sea EXACTAMENTE el montoTotal.
   * 5. Punto 2: cada pago valida montoRecibido >= monto (cobro) y calcula
   *    cambio = montoRecibido - monto antes de persistir.
   * 6. Punto 3: la transacción se envuelve en try/catch; los errores conocidos
   *    de Prisma y de negocio se devuelven como HTTP 400 descriptivos.
   * 7. Tras confirmar, emite VENTA_COMPLETADA_EVENTO (el módulo Catalog
   *    descontará stock al escucharlo).
   */
  async crear(dto: CrearVentaDto, usuario: UsuarioAutenticado) {
    try {
      const sesion = await this.caja.getSesionActiva();
      if (!sesion) {
        throw new BadRequestException(
          'No hay una sesión de caja abierta. Abra la caja antes de registrar ventas.',
        );
      }

      const tipoCambio = sesion.tipoCambioDia;
      if (!tipoCambio.gt(0)) {
        throw new BadRequestException(
          'El tipo de cambio de la sesión de caja no es válido; actualícelo abriendo caja de nuevo.',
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
    }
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

  // ==========================================================================
  // Privados
  // ==========================================================================

  /**
   * Convierte cada CrearPagoDto a PagoNormalizado:
   *  - montoPagado: lo que se cobra con el método (en la divisa del pago).
   *  - montoRecibido: lo que el cliente entregó; si viene vacío se asume el
   *    cobro exacto (montoRecibido = montoPagado).
   *  - cambio = montoRecibido - montoPagado (Punto 2: lo calcula el backend).
   *  - TARJETA/TRANSFERENCIA siempre cobran exacto (sin cambio).
   */
  private normalizarYPagos(dtos: CrearPagoDto[]): PagoNormalizado[] {
    return dtos.map((dto) => {
      const montoPagado = new Prisma.Decimal(dto.monto).toDecimalPlaces(2);

      let montoRecibido = montoPagado;
      if (dto.montoRecibido !== undefined && dto.montoRecibido !== null && dto.montoRecibido !== '') {
        montoRecibido = new Prisma.Decimal(dto.montoRecibido).toDecimalPlaces(2);
      }

      if (dto.metodo !== 'EFECTIVO') {
        // Cargo exacto en electrónicos: el cambio no aplica.
        montoRecibido = montoPagado;
      }

      const cambio = montoRecibido.minus(montoPagado).toDecimalPlaces(2);

      return {
        metodo: dto.metodo,
        moneda: dto.moneda,
        montoPagado,
        montoRecibido,
        cambio,
        codigoAutorizacion: dto.metodo === 'TARJETA' ? (dto.codigoAutorizacion?.trim() ?? null) : null,
        folioOperacion: dto.metodo === 'TRANSFERENCIA' ? (dto.folioOperacion?.trim() ?? null) : null,
      };
    });
  }

  /**
   * Reglas de pago (Puntos 1 y 2):
   *  - Cada pago > 0.
   *  - Punto 2: montoRecibido >= montoPagado (cobro); el cambio se entrega al
   *    cliente y NO cuenta como importe cobrado.
   *  - TARJETA exige codigoAutorizacion; TRANSFERENCIA exige folioOperacion.
   *  - Punto 1: cada pago se convierte a la divisa base de la venta con el
   *    tipo de cambio del cierre activo; la suma de los pagos convertidos
   *    debe ser EXACTAMENTE igual al montoTotal (comparación a centavos).
   */
  private validarPagos(
    pagos: PagoNormalizado[],
    montoTotal: Prisma.Decimal,
    monedaVenta: 'MXN' | 'USD',
    tipoCambio: Prisma.Decimal,
  ): void {
    let suma = new Prisma.Decimal(0);
    let cambioTotal = new Prisma.Decimal(0);

    for (const pago of pagos) {
      if (pago.montoPagado.lte(0)) {
        throw new BadRequestException('Cada pago debe ser mayor a cero.');
      }
      if (pago.montoRecibido.lt(pago.montoPagado)) {
        throw new BadRequestException(
          `El monto recibido (${pago.montoRecibido.toFixed(2)} ${pago.moneda}) no puede ser menor al monto requerido (${pago.montoPagado.toFixed(2)} ${pago.moneda}).`,
        );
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

      suma = suma.plus(this.convertirABase(pago.montoPagado, pago.moneda, monedaVenta, tipoCambio));
      cambioTotal = cambioTotal.plus(pago.cambio);
    }
    suma = suma.toDecimalPlaces(2);

    // Comparación exacta a centavos: evita falsos positivos por redondeo binario.
    const sumaCentavos = suma.times(100).toDecimalPlaces(0);
    const totalCentavos = montoTotal.times(100).toDecimalPlaces(0);
    if (!sumaCentavos.eq(totalCentavos)) {
      const detalle = pagos
        .map((p) => `${p.metodo} ${p.montoPagado.toFixed(2)} ${p.moneda}`)
        .join(' + ');
      throw new BadRequestException(
        `La suma de los pagos convertidos a ${monedaVenta} (${detalle} = $${suma.toFixed(2)} ${monedaVenta}) debe ser exactamente igual al monto total ($${montoTotal.toFixed(2)} ${monedaVenta}). Revise los montos por método de pago.`,
      );
    }
  }

  /**
   * Punto 1: convierte el monto de un pago a la divisa base de la venta usando
   * el tipo de cambio del cierre de caja activo (MXN por 1 USD).
   */
  private convertirABase(
    monto: Prisma.Decimal,
    monedaPago: 'MXN' | 'USD',
    monedaVenta: 'MXN' | 'USD',
    tipoCambio: Prisma.Decimal,
  ): Prisma.Decimal {
    if (monedaPago === monedaVenta) {
      return monto;
    }
    const convertido =
      monedaPago === 'MXN' && monedaVenta === 'USD'
        ? monto.div(tipoCambio)
        : monto.times(tipoCambio);
    return convertido.toDecimalPlaces(2);
  }

  /**
   * Punto 3: traduce cualquier error de la creación de venta a una respuesta
   * HTTP descriptiva. Los errores de negocio (BadRequest/Conflict/NotFound/
   * Forbidden) se respetan tal cual; los errores conocidos de Prisma se
   * convierten en 400 con mensaje claro; el resto se registra y se devuelve
   * un 500 con contexto, nunca un fallo opaco.
   */
  private traducirErrorVenta(error: unknown): Error {
    if (
      error instanceof BadRequestException ||
      error instanceof ConflictException ||
      error instanceof NotFoundException ||
      error instanceof ForbiddenException
    ) {
      return error;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          return new BadRequestException(
            'Conflicto de unicidad al registrar la venta (registro duplicado). Reintente el cobro en unos segundos.',
          );
        case 'P2003':
          return new BadRequestException(
            'La venta referencia un producto, variante, modificador o sesión de caja que ya no existe. Refresque el catálogo e intente de nuevo.',
          );
        case 'P2025':
          return new BadRequestException(
            'No se encontró el registro que la venta intenta actualizar o asociar. Verifique que la sesión de caja siga abierta.',
          );
        default:
          this.logger.error(`Error Prisma conocido (código ${error.code}) al crear venta: ${error.message}`);
          return new BadRequestException(
            `No fue posible registrar la venta por una restricción de datos (código ${error.code}). Verifique la información e intente de nuevo.`,
          );
      }
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      this.logger.error(`Validación de datos en Prisma al crear venta: ${error.message}`);
      return new BadRequestException(
        'Los datos enviados no cumplen el formato esperado por la base de datos (campos nulos o tipos incorrectos). Revise items, pagos y montos.',
      );
    }

    this.logger.error(
      `Error inesperado al crear venta: ${error instanceof Error ? error.stack : String(error)}`,
    );
    return new InternalServerErrorException(
      'Error interno al registrar la venta. El equipo técnico ya recibió el detalle; verifique la sesión de caja y reintente.',
    );
  }
}
