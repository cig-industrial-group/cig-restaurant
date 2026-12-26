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
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { EsMonto } from '../../shared/validators';

export const METODOS_PAGO = ['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'] as const;
export const MONEDAS = ['MXN', 'USD'] as const;

/**
 * Una fila de pago dentro de la venta.
 *
 * Punto 1: cada pago declara su PROPIA divisa (MXN o USD), independiente de la
 * divisa base de la venta; el backend la convierte con el tipo de cambio del
 * cierre de caja activo.
 *
 * Punto 2: `monto` es lo que se cobra con ese método y `montoRecibido` lo que el
 * cliente entrega (solo relevante en EFECTIVO); el backend calcula el cambio.
 */
export class CrearPagoDto {
  @IsIn(METODOS_PAGO, { message: 'El método de pago debe ser EFECTIVO, TARJETA o TRANSFERENCIA.' })
  metodo!: (typeof METODOS_PAGO)[number];

  @IsIn(MONEDAS, { message: 'La divisa del pago debe ser MXN o USD.' })
  moneda!: (typeof MONEDAS)[number];

  @IsNotEmpty({ message: 'El monto del pago es obligatorio.' })
  @EsMonto()
  monto!: string;

  /**
   * Monto que el cliente entregó en la divisa del pago. Si se omite o es menor
   * al monto, el backend lo toma como cobro exacto (montoRecibido = monto).
   * Punto 3: validación estricta de tipos para evitar errores 500 por datos malformados.
   */
  @IsOptional()
  @ValidateIf((o: CrearPagoDto) => o.montoRecibido !== undefined && o.montoRecibido !== null && o.montoRecibido !== '')
  @IsNotEmpty({ message: 'El monto recibido no puede estar vacío: envíe un monto válido o omita el campo.' })
  @EsMonto()
  montoRecibido?: string;

  /** Punto 3: obligatorio (y no vacío) cuando el método es TARJETA. */
  @ValidateIf((o: CrearPagoDto) => o.metodo === 'TARJETA')
  @IsNotEmpty({ message: 'Los pagos con TARJETA requieren el código de autorización.' })
  @IsString()
  @MaxLength(60)
  codigoAutorizacion?: string;

  /** Punto 3: obligatorio (y no vacío) cuando el método es TRANSFERENCIA. */
  @ValidateIf((o: CrearPagoDto) => o.metodo === 'TRANSFERENCIA')
  @IsNotEmpty({ message: 'Los pagos por TRANSFERENCIA requieren el folio de operación.' })
  @IsString()
  @MaxLength(60)
  folioOperacion?: string;
}

/** Un item de la venta (congelado por el backend al momento de cobrar). */
export class CrearItemVentaDto {
  @IsNotEmpty({ message: 'El identificador del producto es obligatorio.' })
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
  @IsIn(MONEDAS, { message: 'La moneda base de la venta debe ser MXN o USD.' })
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
