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

import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EsMonto } from '../../shared/validators';

/** DTO de creación de categoría. */
export class CrearCategoriaDto {
  @IsString()
  @MinLength(2, { message: 'El nombre de la categoría debe tener al menos 2 caracteres.' })
  @MaxLength(80)
  nombre!: string;
}

/** DTO de actualización de categoría. */
export class ActualizarCategoriaDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre!: string;
}

/** DTO de una variante dentro del formulario dinámico de producto. */
export class CrearVarianteDto {
  @IsString()
  @MinLength(1, { message: 'El nombre de la variante es obligatorio.' })
  @MaxLength(80)
  nombre!: string;

  @EsMonto()
  ajustePrecio!: string;

  @IsInt()
  @Min(0)
  stockEspecifico!: number;
}

/** DTO de un modificador dentro de un grupo. */
export class CrearModificadorDto {
  @IsString()
  @MinLength(1, { message: 'El nombre del modificador es obligatorio.' })
  @MaxLength(80)
  nombre!: string;

  @EsMonto()
  precioAdicional!: string;
}

/** DTO de un grupo de modificadores con sus reglas. */
export class CrearGrupoModificadorDto {
  @IsString()
  @MinLength(2, { message: 'El nombre del grupo es obligatorio.' })
  @MaxLength(80)
  nombre!: string;

  @IsBoolean()
  esObligatorio!: boolean;

  @IsInt()
  @Min(1, { message: 'maxSeleccion debe ser al menos 1.' })
  @Max(20)
  maxSeleccion!: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Cada grupo debe incluir al menos un modificador.' })
  @ValidateNested({ each: true })
  @Type(() => CrearModificadorDto)
  modificadores!: CrearModificadorDto[];
}

/** DTO de creación/actualización completa de producto (con anidados). */
export class CrearProductoDto {
  @IsString()
  categoriaId!: string;

  @IsString()
  @MinLength(2, { message: 'El nombre del producto debe tener al menos 2 caracteres.' })
  @MaxLength(120)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @EsMonto()
  precioBaseMXN!: string;

  @EsMonto()
  costo!: string;

  @IsInt()
  @Min(0)
  stockGeneral!: number;

  @IsOptional()
  @IsBoolean()
  tieneVariantes?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CrearVarianteDto)
  variantes?: CrearVarianteDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CrearGrupoModificadorDto)
  gruposMod?: CrearGrupoModificadorDto[];
}
