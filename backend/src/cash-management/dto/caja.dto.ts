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

import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { EsMonto } from '../../shared/validators';

export const MONEDAS = ['MXN', 'USD'] as const;

/** POST /caja/apertura */
export class AbrirCajaDto {
  @EsMonto()
  aperturaMXN!: string;

  @EsMonto()
  aperturaUSD!: string;

  /** Tipo de cambio del día en MXN por 1 USD (ej. "18.5000"). */
  @EsMonto()
  tipoCambioDia!: string;
}

/** POST /caja/gasto */
export class RegistrarGastoDto {
  @IsString()
  @MinLength(3, { message: 'La descripción del gasto debe tener al menos 3 caracteres.' })
  @MaxLength(200)
  descripcion!: string;

  @EsMonto()
  monto!: string;

  @IsIn(MONEDAS, { message: 'La moneda del gasto debe ser MXN o USD.' })
  moneda!: (typeof MONEDAS)[number];
}

/** POST /caja/cierre */
export class CerrarCajaDto {
  @EsMonto()
  efectivoRealMXN!: string;

  @EsMonto()
  efectivoRealUSD!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notasCierre?: string;

  /**
   * Requerida solo cuando la diferencia supera la tolerancia del 1%:
   * contraseña de un usuario GERENTE o ADMIN activo que autoriza el cierre.
   */
  @IsOptional()
  @IsString()
  contrasenaGerente?: string;
}
