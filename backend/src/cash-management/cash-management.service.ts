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

import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CierreCaja, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AbrirCajaDto, CerrarCajaDto, RegistrarGastoDto } from './dto/caja.dto';
import { ICashManagementService, SesionCajaActiva } from './icash-management.service';
import { UsuarioAutenticado } from '../auth/decoradores';

/** Resumen vivo de la sesión (se recalcula bajo demanda). */
export interface ResumenCaja {
  ventasEfectivoMXN: Prisma.Decimal;
  ventasEfectivoUSD: Prisma.Decimal;
  gastosMXN: Prisma.Decimal;
  gastosUSD: Prisma.Decimal;
  esperadoMXN: Prisma.Decimal;
  esperadoUSD: Prisma.Decimal;
}

/** Gasto de la sesión visto por el frontend. */
export interface GastoSesion {
  id: string;
  descripcion: string;
  monto: Prisma.Decimal;
  moneda: string;
  fechaHora: Date;
  usuarioNombre: string;
}

/** Sesión activa expandida para la Vista Caja del frontend. */
export interface SesionActivaDetalle extends SesionCajaActiva {
  usuarioNombre: string;
  resumen: ResumenCaja;
  gastos: GastoSesion[];
}

type ClientePrisma = PrismaService | Prisma.TransactionClient;

const INCLUSION_CIERRE = {
  usuario: { select: { nombreCompleto: true } },
  gastos: { include: { usuario: { select: { nombreCompleto: true } } } },
} satisfies Prisma.CierreCajaInclude;

/**
 * Módulo CashManagement: dueño de la caja (CierreCaja, GastoOperativo).
 *
 * Fórmulas de cierre (por moneda):
 *   efectivoEsperado = apertura + totalVentasEfectivo − totalGastos
 *   diferencia       = efectivoReal − efectivoEsperado
 *   Si ABS(diferencia) > ABS(esperado) × 0.01 en CUALQUIER moneda, el cierre
 *   exige la contraseña de un GERENTE/ADMIN activo para autorizarse.
 *
 * Nota: el esquema solo persiste totalGastosMXN; los gastos en USD sí se
 * descuentan del esperado USD al calcular el cierre (se calculan al vuelo
 * desde GastoOperativo), de modo que la conciliación sea correcta en ambas
 * monedas.
 */
@Injectable()
export class CashManagementService implements ICashManagementService {
  constructor(private readonly prisma: PrismaService) {}

  /** CONTRATO (ICashManagementService): sesión abierta o null. */
  async getSesionActiva(): Promise<SesionCajaActiva | null> {
    const cierre = await this.prisma.cierreCaja.findFirst({
      where: { fechaCierre: null },
      orderBy: { fechaApertura: 'desc' },
    });
    return cierre ?? null;
  }

  /** Detalle vivo de la sesión para la Vista Caja (con resumen y gastos). */
  async getSesionActivaDetalle(): Promise<SesionActivaDetalle | null> {
    const cierre = await this.prisma.cierreCaja.findFirst({
      where: { fechaCierre: null },
      orderBy: { fechaApertura: 'desc' },
      include: INCLUSION_CIERRE,
    });
    if (!cierre) return null;

    const resumen = await this.calcularResumen(cierre, this.prisma);
    return {
      id: cierre.id,
      usuarioId: cierre.usuarioId,
      usuarioNombre: cierre.usuario.nombreCompleto,
      fechaApertura: cierre.fechaApertura,
      aperturaMXN: cierre.aperturaMXN,
      aperturaUSD: cierre.aperturaUSD,
      tipoCambioDia: cierre.tipoCambioDia,
      resumen,
      gastos: cierre.gastos.map((g): GastoSesion => ({
        id: g.id,
        descripcion: g.descripcion,
        monto: g.monto,
        moneda: g.moneda,
        fechaHora: g.fechaHora,
        usuarioNombre: g.usuario.nombreCompleto,
      })),
    };
  }

  async abrirCaja(dto: AbrirCajaDto, usuario: UsuarioAutenticado): Promise<CierreCaja> {
    const abierta = await this.prisma.cierreCaja.findFirst({ where: { fechaCierre: null } });
    if (abierta) {
      throw new ConflictException(
        'Ya existe una sesión de caja abierta. Debe cerrarla antes de abrir una nueva.',
      );
    }

    const tipoCambio = new Prisma.Decimal(dto.tipoCambioDia);
    if (tipoCambio.lte(0)) {
      throw new BadRequestException('El tipo de cambio del día debe ser mayor a cero.');
    }

    const aperturaMXN = new Prisma.Decimal(dto.aperturaMXN);
    const aperturaUSD = new Prisma.Decimal(dto.aperturaUSD);

    return this.prisma.cierreCaja.create({
      data: {
        usuarioId: usuario.id,
        aperturaMXN,
        aperturaUSD,
        tipoCambioDia: tipoCambio,
        // Campos obligatorios del esquema: en la apertura se inician de forma
        // coherente (esperado = real = apertura, diferencia 0). Se consolidan
        // con los valores reales al momento del cierre.
        efectivoEsperadoMXN: aperturaMXN,
        efectivoEsperadoUSD: aperturaUSD,
        efectivoRealMXN: aperturaMXN,
        efectivoRealUSD: aperturaUSD,
        diferenciaMXN: new Prisma.Decimal(0),
        diferenciaUSD: new Prisma.Decimal(0),
      },
      include: INCLUSION_CIERRE,
    });
  }

  async registrarGasto(dto: RegistrarGastoDto, usuario: UsuarioAutenticado) {
    const sesion = await this.getSesionActiva();
    if (!sesion) {
      throw new BadRequestException('No hay una sesión de caja abierta.');
    }
    const monto = new Prisma.Decimal(dto.monto);
    if (monto.lte(0)) {
      throw new BadRequestException('El monto del gasto debe ser mayor a cero.');
    }

    return this.prisma.gastoOperativo.create({
      data: {
        cierreCajaId: sesion.id,
        usuarioId: usuario.id,
        descripcion: dto.descripcion,
        monto,
        moneda: dto.moneda,
      },
      include: { usuario: { select: { nombreCompleto: true } } },
    });
  }

  /**
   * Cierre de caja (transaccional): congela los totales calculados, valida la
   * tolerancia del 1% y exige contraseña de gerente si se excede.
   */
  async cerrarCaja(dto: CerrarCajaDto, _usuario: UsuarioAutenticado): Promise<CierreCaja> {
    return this.prisma.$transaction(async (tx) => {
      const cierre = await tx.cierreCaja.findFirst({
        where: { fechaCierre: null },
        orderBy: { fechaApertura: 'desc' },
      });
      if (!cierre) {
        throw new BadRequestException('No hay una sesión de caja abierta para cerrar.');
      }

      const resumen = await this.calcularResumen(cierre, tx);

      const efectivoRealMXN = new Prisma.Decimal(dto.efectivoRealMXN);
      const efectivoRealUSD = new Prisma.Decimal(dto.efectivoRealUSD);
      const diferenciaMXN = efectivoRealMXN.minus(resumen.esperadoMXN).toDecimalPlaces(2);
      const diferenciaUSD = efectivoRealUSD.minus(resumen.esperadoUSD).toDecimalPlaces(2);

      const excedeTolerancia =
        diferenciaMXN.abs().gt(resumen.esperadoMXN.abs().times(0.01)) ||
        diferenciaUSD.abs().gt(resumen.esperadoUSD.abs().times(0.01));

      if (excedeTolerancia) {
        const autorizado = dto.contrasenaGerente
          ? await this.validarPasswordGerente(dto.contrasenaGerente, tx)
          : false;
        if (!autorizado) {
          throw new ForbiddenException(
            'La diferencia de efectivo excede la tolerancia del 1%. Se requiere la contraseña de un gerente o administrador activo para autorizar el cierre.',
          );
        }
      }

      return tx.cierreCaja.update({
        where: { id: cierre.id },
        data: {
          totalVentasEfectivoMXN: resumen.ventasEfectivoMXN,
          totalVentasEfectivoUSD: resumen.ventasEfectivoUSD,
          totalGastosMXN: resumen.gastosMXN,
          efectivoEsperadoMXN: resumen.esperadoMXN,
          efectivoEsperadoUSD: resumen.esperadoUSD,
          efectivoRealMXN,
          efectivoRealUSD,
          diferenciaMXN,
          diferenciaUSD,
          notasCierre: dto.notasCierre ?? null,
          fechaCierre: new Date(),
        },
        include: INCLUSION_CIERRE,
      });
    });
  }

  /** Historial de cierres (descendente). */
  async historial(limite = 100): Promise<CierreCaja[]> {
    return this.prisma.cierreCaja.findMany({
      orderBy: { fechaApertura: 'desc' },
      take: Math.min(Math.max(Number(limite) || 100, 1), 500),
      include: INCLUSION_CIERRE,
    });
  }

  async detalleCierre(id: string): Promise<CierreCaja> {
    const cierre = await this.prisma.cierreCaja.findUnique({
      where: { id },
      include: INCLUSION_CIERRE,
    });
    if (!cierre) {
      throw new NotFoundException('El cierre de caja indicado no existe.');
    }
    return cierre;
  }

  // ==========================================================================
  // Privados
  // ==========================================================================

  /**
   * Resumen de la sesión: ventas en efectivo por moneda (solo COMPLETADAS,
   * sumando los pagos EFECTIVO de cada venta), gastos por moneda y efectivo
   * esperado. Acepta un cliente transaccional para usarse dentro del cierre.
   */
  private async calcularResumen(cierre: CierreCaja, cliente: ClientePrisma): Promise<ResumenCaja> {
    const [ventas, gastos] = await Promise.all([
      cliente.venta.findMany({
        where: { cierreCajaId: cierre.id, estado: 'COMPLETADA' },
        // Punto 1: la divisa la define cada PAGO, ya no la venta.
        select: { pagos: { select: { metodo: true, moneda: true, montoPagado: true } } },
      }),
      cliente.gastoOperativo.findMany({ where: { cierreCajaId: cierre.id } }),
    ]);

    let ventasEfectivoMXN = new Prisma.Decimal(0);
    let ventasEfectivoUSD = new Prisma.Decimal(0);
    for (const venta of ventas) {
      for (const pago of venta.pagos) {
        if (pago.metodo !== 'EFECTIVO') continue;
        // El efectivo físico entra al cajón en la divisa en la que se entregó.
        if (pago.moneda === 'MXN') {
          ventasEfectivoMXN = ventasEfectivoMXN.plus(pago.montoPagado);
        } else {
          ventasEfectivoUSD = ventasEfectivoUSD.plus(pago.montoPagado);
        }
      }
    }

    let gastosMXN = new Prisma.Decimal(0);
    let gastosUSD = new Prisma.Decimal(0);
    for (const gasto of gastos) {
      if (gasto.moneda === 'MXN') gastosMXN = gastosMXN.plus(gasto.monto);
      else gastosUSD = gastosUSD.plus(gasto.monto);
    }

    return {
      ventasEfectivoMXN,
      ventasEfectivoUSD,
      gastosMXN,
      gastosUSD,
      esperadoMXN: cierre.aperturaMXN.plus(ventasEfectivoMXN).minus(gastosMXN).toDecimalPlaces(2),
      esperadoUSD: cierre.aperturaUSD.plus(ventasEfectivoUSD).minus(gastosUSD).toDecimalPlaces(2),
    };
  }

  /** Valida la contraseña contra TODOS los GERENTE/ADMIN activos (bcrypt). */
  private async validarPasswordGerente(password: string, cliente: ClientePrisma): Promise<boolean> {
    const autorizadores = await cliente.usuario.findMany({
      where: { rol: { in: ['GERENTE', 'ADMIN'] }, activo: true },
      select: { passwordHash: true },
    });
    for (const autorizador of autorizadores) {
      if (await bcrypt.compare(password, autorizador.passwordHash)) {
        return true;
      }
    }
    return false;
  }
}
