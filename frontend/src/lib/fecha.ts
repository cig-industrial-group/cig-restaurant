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

import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Zona horaria de despliegue para TODAS las fechas mostradas al usuario.
 * La app la consulta a /api/configuracion/publica al iniciar (clave
 * TIMEZONE, por defecto 'America/Tijuana') y la fija aquí. El
 * almacenamiento en base de datos permanece intacto (UTC): solo cambia
 * la PRESENTACIÓN.
 */
const ZONA_POR_DEFECTO = 'America/Tijuana';
let zonaHorariaActual: string = ZONA_POR_DEFECTO;

export function setZonaHoraria(zona: string): void {
  try {
    // Valida que la zona exista antes de fijarla.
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

/** "2026-12-24T20:30:00.000Z" → "24/12/2026 12:30" (en la zona configurada). */
export function fechaHora(iso: string): string {
  return dayjs(iso).tz(zonaHorariaActual).format('DD/MM/YYYY HH:mm');
}

/** Solo la hora, útil en listados compactos. */
export function hora(iso: string): string {
  return dayjs(iso).tz(zonaHorariaActual).format('HH:mm');
}

/** Solo la fecha. */
export function fecha(iso: string): string {
  return dayjs(iso).tz(zonaHorariaActual).format('DD/MM/YYYY');
}
