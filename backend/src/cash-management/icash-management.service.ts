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

import { Prisma } from '@prisma/client';

/**
 * CONTRATO del módulo CashManagement.
 *
 * El módulo Sales lo consume (token ICASH_MANAGEMENT_SERVICE) para conocer
 * la sesión de caja activa (tipo de cambio del día y cierre al que vincular
 * las ventas) sin acoplarse a su implementación.
 */

/** Vista mínima de la sesión de caja activa que Sales necesita para operar. */
export interface SesionCajaActiva {
  id: string;
  usuarioId: string;
  fechaApertura: Date;
  aperturaMXN: Prisma.Decimal;
  aperturaUSD: Prisma.Decimal;
  tipoCambioDia: Prisma.Decimal;
}

/** Interfaz de servicio (contrato) expuesta por el módulo CashManagement. */
export interface ICashManagementService {
  /** Devuelve la sesión de caja abierta, o null si no hay ninguna. */
  getSesionActiva(): Promise<SesionCajaActiva | null>;
}

/** Token de inyección del contrato. */
export const ICASH_MANAGEMENT_SERVICE = Symbol('ICashManagementService');
