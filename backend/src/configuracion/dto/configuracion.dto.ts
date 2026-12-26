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

import { applyDecorators } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpsertConfiguracionDto {
  @IsString()
  @MinLength(1, { message: 'El valor de la configuración es obligatorio.' })
  @MaxLength(200)
  valor!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;
}

/**
 * Ayuda de tipado para claves de configuración conocidas.
 * (Mantenida exportada para uso interno del módulo.)
 */
export type ClaveConfiguracion = 'TIMEZONE' | (string & {});
