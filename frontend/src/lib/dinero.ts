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

/**
 * Aritmética monetaria en CENTAVOS enteros.
 *
 * Toda suma/resta/comparación de dinero en el frontend se hace en centavos
 * para evitar los errores clásicos del punto flotante (0.1 + 0.2 !== 0.3).
 * Al enviar montos al backend SIEMPRE se usan strings con 2 decimales.
 */

import type { Moneda } from '../types';

/** Convierte "150.50" | 150.5 → 15050 centavos. Devuelve null si es inválido. */
export function aCentavos(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(texto)) return null;
  return Math.round(parseFloat(texto) * 100);
}

/** 15050 → "150.50" (formato que exige la API). */
export function centavosAString(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

/** Convierte la entrada del usuario (input) a centavos; null si no es un monto válido. */
export function inputACentavos(texto: string): number | null {
  return aCentavos(texto);
}

/** Formatea centavos como moneda MXN. */
export function formatoMXN(centavos: number): string {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(centavos / 100);
}

/** Formatea centavos como moneda USD. */
export function formatoUSD(centavos: number): string {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'USD' }).format(centavos / 100);
}

/** Formatea según la moneda indicada. */
export function formatoMoneda(centavos: number, moneda: 'MXN' | 'USD'): string {
  return moneda === 'MXN' ? formatoMXN(centavos) : formatoUSD(centavos);
}

/** Convierte un string Decimal recibido de la API a centavos (null si inválido). */
export function stringDecimalACentavos(valor: string | null | undefined): number {
  const centavos = aCentavos(valor ?? '0');
  return centavos ?? 0;
}

/** Convierte centavos MXN a centavos USD usando el tipo de cambio (MXN por 1 USD). */
export function centavosMXNaUSD(centavosMXN: number, tipoCambio: number): number {
  if (!(tipoCambio > 0)) return 0;
  return Math.round(centavosMXN / tipoCambio);
}

/**
 * Punto 1: convierte centavos de la divisa de un pago a la divisa base de la
 * venta usando el tipo de cambio del cierre de caja (MXN por 1 USD).
 *  - MXN -> USD: divide entre el tipo de cambio.
 *  - USD -> MXN: multiplica por el tipo de cambio.
 * Mismas divisas: devuelve el valor sin cambios.
 */
export function convertirCentavosEntreDivisas(
  centavos: number,
  divisaOrigen: Moneda,
  divisaDestino: Moneda,
  tipoCambio: number,
): number {
  if (divisaOrigen === divisaDestino) return centavos;
  if (!(tipoCambio > 0)) return 0;
  return divisaOrigen === 'MXN' && divisaDestino === 'USD'
    ? Math.round(centavos / tipoCambio)
    : Math.round(centavos * tipoCambio);
}
