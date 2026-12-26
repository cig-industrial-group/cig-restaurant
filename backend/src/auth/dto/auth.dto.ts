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

import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const ROLES = ['ADMIN', 'GERENTE', 'CAJERO', 'COCINA'] as const;

export class LoginDto {
  @IsEmail({}, { message: 'Debe proporcionar un correo electrónico válido.' })
  email!: string;

  @IsString()
  @MinLength(1, { message: 'La contraseña es obligatoria.' })
  password!: string;
}

export class CrearUsuarioDto {
  @IsEmail({}, { message: 'Debe proporcionar un correo electrónico válido.' })
  email!: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(64)
  password!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(120)
  nombreCompleto!: string;

  @IsIn(ROLES, { message: 'El rol debe ser ADMIN, GERENTE, CAJERO o COCINA.' })
  rol!: (typeof ROLES)[number];
}

export class ActualizarUsuarioDto {
  @IsOptional()
  @IsIn(ROLES, { message: 'El rol debe ser ADMIN, GERENTE, CAJERO o COCINA.' })
  rol?: (typeof ROLES)[number];

  @IsOptional()
  @IsIn([true, false], { message: 'activo debe ser verdadero o falso.' })
  activo?: boolean;
}
