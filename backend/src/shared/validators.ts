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
import { IsString, Matches } from 'class-validator';

/**
 * Patrón monetario compartido: enteros o decimales positivos con 1 o 2
 * decimales, SIEMPRE como string (p. ej. "150", "150.5", "150.50").
 *
 * Se usa string a propósito: JSON.parse de números flotantes introduce errores
 * binarios de redondeo (0.1 + 0.2 !== 0.3). Al viajar como string, el backend
 * lo convierte a Decimal con precisión exacta de centavos.
 */
export const PATRON_MONEDA = /^\d{1,9}(\.\d{1,2})?$/;

/**
 * Validador reutilizable para montos de dinero en los DTOs.
 *
 * @example
 * @EsMonto()
 * monto!: string;
 */
export function EsMonto(): PropertyDecorator {
  return applyDecorators(
    IsString(),
    Matches(PATRON_MONEDA, {
      message: 'El monto debe ser un número positivo con hasta 2 decimales, enviado como texto (ej. "150.50").',
    }),
  );
}
