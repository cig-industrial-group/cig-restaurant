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

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Zona horaria configurada por instalación. UTC es el respaldo neutral.
 * El servidor y la base de datos conservan sus marcas de tiempo; esta zona
 * solo afecta la presentación en la interfaz.
 */
const ZONA_POR_DEFECTO = 'UTC';
let zonaHorariaActual: string = ZONA_POR_DEFECTO;

export function setZonaHoraria(zona: string): void {
  try {
    dayjs().tz(zona);
    zonaHorariaActual = zona;
    dayjs.tz.setDefault(zona);
  } catch {
    zonaHorariaActual = ZONA_POR_DEFECTO;
    dayjs.tz.setDefault(ZONA_POR_DEFECTO);
  }
}

export function getZonaHoraria(): string {
  return zonaHorariaActual;
}

/** ISO-8601 → fecha y hora en la zona configurada. */
export function fechaHora(iso: string): string {
  return dayjs(iso).tz(zonaHorariaActual).format('DD/MM/YYYY HH:mm');
}

/** Solo la hora. */
export function hora(iso: string): string {
  return dayjs(iso).tz(zonaHorariaActual).format('HH:mm');
}

/** Solo la fecha. */
export function fecha(iso: string): string {
  return dayjs(iso).tz(zonaHorariaActual).format('DD/MM/YYYY');
}
