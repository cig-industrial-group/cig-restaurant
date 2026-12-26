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

import { BadRequestException, Injectable } from '@nestjs/common';
import { Configuracion } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertConfiguracionDto } from './dto/configuracion.dto';

/** Clave canónica de la zona horaria del sistema. */
export const CLAVE_TIMEZONE = 'TIMEZONE';
/** Zona horaria por defecto del negocio. */
export const TIMEZONE_POR_DEFECTO = 'America/Tijuana';

@Injectable()
export class ConfiguracionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Configuración pública leída por el frontend AL ARRANCAR la aplicación:
   * se usa para formatear todas las fechas que ve el usuario, sin alterar
   * el almacenamiento (UTC) en la base de datos.
   */
  async configuracionPublica(): Promise<{ timezone: string }> {
    const config = await this.prisma.configuracion.findUnique({ where: { clave: CLAVE_TIMEZONE } });
    return { timezone: config?.valor ?? TIMEZONE_POR_DEFECTO };
  }

  async listar(): Promise<Configuracion[]> {
    return this.prisma.configuracion.findMany({ orderBy: { clave: 'asc' } });
  }

  async actualizar(clave: string, dto: UpsertConfiguracionDto): Promise<Configuracion> {
    if (clave === CLAVE_TIMEZONE) {
      this.validarZonaHoraria(dto.valor);
    }
    return this.prisma.configuracion.upsert({
      where: { clave },
      create: { clave, valor: dto.valor, descripcion: dto.descripcion },
      update: { valor: dto.valor, ...(dto.descripcion !== undefined ? { descripcion: dto.descripcion } : {}) },
    });
  }

  /** Valida que la zona horaria exista según Intl (sin excepciones silenciosas). */
  private validarZonaHoraria(valor: string): void {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: valor });
    } catch {
      throw new BadRequestException(
        `"${valor}" no es una zona horaria válida (ej. "America/Tijuana", "America/Mexico_City", "UTC").`,
      );
    }
  }
}
