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

import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { EsMonto } from '../../shared/validators';

export const METODOS_PAGO = ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'] as const;
export const MONEDAS = ['MXN', 'USD'] as const;

/** Una fila de pago dentro de la venta. */
export class CrearPagoDto {
  @IsIn(METODOS_PAGO, { message: 'El método de pago debe ser EFECTIVO, TARJETA o TRANSFERENCIA.' })
  metodo!: (typeof METODOS_PAGO)[number];

  @EsMonto()
  monto!: string;

  /** Requerido si metodo == TARJETA. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  codigoAutorizacion?: string;

  /** Requerido si metodo == TRANSFERENCIA. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  folioOperacion?: string;
}

/** Un item de la venta (congelado por el backend al momento de cobrar). */
export class CrearItemVentaDto {
  @IsString()
  productoId!: string;

  @IsOptional()
  @IsString()
  varianteId?: string;

  @IsInt()
  @Min(1)
  @Max(999)
  cantidad!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notas?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  modificadorIds?: string[];
}

/** Payload de POST /ventas. */
export class CrearVentaDto {
  @IsIn(MONEDAS, { message: 'La moneda debe ser MXN o USD.' })
  moneda!: (typeof MONEDAS)[number];

  @IsArray()
  @ArrayMinSize(1, { message: 'La venta debe incluir al menos un item.' })
  @ValidateNested({ each: true })
  @Type(() => CrearItemVentaDto)
  items!: CrearItemVentaDto[];

  /** Hasta 3 filas de pago (regla de negocio del POS). */
  @IsArray()
  @ArrayMinSize(1, { message: 'La venta debe incluir al menos un pago.' })
  @ArrayMaxSize(3, { message: 'Se permiten máximo 3 filas de pago.' })
  @ValidateNested({ each: true })
  @Type(() => CrearPagoDto)
  pagos!: CrearPagoDto[];
}
