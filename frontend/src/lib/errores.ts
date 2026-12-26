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

import { AxiosError } from 'axios';

interface ErrorNest {
  message?: string | string[];
}

/**
 * Extrae un mensaje legible de un error Axios/NestJS.
 * Nest devuelve { message: string | string[], statusCode, error }.
 */
export function mensajeDeError(error: unknown): string {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ErrorNest | undefined;
    if (data?.message) {
      if (Array.isArray(data.message)) {
        return data.message.join(' · ');
      }
      return data.message;
    }
    if (error.code === 'ERR_NETWORK') {
      return 'No fue posible conectar con el servidor. Verifique su conexión.';
    }
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Ocurrió un error inesperado.';
}
