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

import { SetMetadata } from '@nestjs/common';

/** Clave de metadatos usada por el decorador y el interceptor de auditoría. */
export const AUDIT_METADATA_KEY = 'cig:audit';

/** Metadatos que declara el endpoint auditado. */
export interface AuditMetadata {
  /** Acción de negocio registrada (ej. 'ANULAR_VENTA'). */
  accion: string;
  /** Tipo de entidad afectada (ej. 'VENTA'). Debe existir en AUDIT_ENTIDADES del interceptor. */
  tipoEntidad?: string;
  /**
   * Nombre del parámetro de ruta (o campo del body) que contiene el
   * identificador de la entidad. Por defecto 'id'. Para Configuracion se usa 'clave'.
   */
  idParam?: string;
}

/**
 * Decorador de auditoría: marca un endpoint para que el interceptor global
 * guarde el estado anterior y el nuevo de la entidad en RegistroAuditoria.
 *
 * @example
 * @Audit('ANULAR_VENTA', 'VENTA')
 * @Post(':id/anular')
 *
 * @example Clave distinta de 'id':
 * @Audit('ACTUALIZAR_CONFIGURACION', 'CONFIGURACION', { idParam: 'clave' })
 */
export function Audit(accion: string, tipoEntidad?: string, opciones?: { idParam?: string }) {
  return SetMetadata<string, AuditMetadata>(AUDIT_METADATA_KEY, {
    accion,
    tipoEntidad,
    idParam: opciones?.idParam,
  });
}
