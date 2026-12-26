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

import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { AUDIT_METADATA_KEY, AuditMetadata } from './audit.decorator';
import { lastValueFrom, of } from 'rxjs';

/** Definición de una entidad auditable: delegate de Prisma + campo de clave única. */
interface DefinicionEntidad {
  modelo: string;
  claveUnica: 'id' | 'clave';
}

/**
 * Registro de entidades auditables. El interceptor lo usa para capturar el
 * estado anterior/nuevo leyendo la tabla correspondiente antes y después
 * de ejecutar el handler.
 */
export const AUDIT_ENTIDADES: Record<string, DefinicionEntidad> = {
  PRODUCTO: { modelo: 'producto', claveUnica: 'id' },
  CATEGORIA: { modelo: 'categoria', claveUnica: 'id' },
  VENTA: { modelo: 'venta', claveUnica: 'id' },
  CIERRE_CAJA: { modelo: 'cierreCaja', claveUnica: 'id' },
  GASTO_OPERATIVO: { modelo: 'gastoOperativo', claveUnica: 'id' },
  USUARIO: { modelo: 'usuario', claveUnica: 'id' },
  CONFIGURACION: { modelo: 'configuracion', claveUnica: 'clave' },
};

/** Claves que jamás deben persistirse en auditoría (contraseñas, tokens, hashes...). */
const CLAVES_SENSIBLES = /(password|contrase|hash|secret|token|authorization|autorizacion)/i;

/**
 * Copia profunda de un objeto eliminando toda clave sensible.
 * Se aplica a estados anteriores/nuevos y a los metadatos (body incluido).
 */
function sanitizar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(sanitizar);
  if (valor && typeof valor === 'object') {
    const limpio: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(valor as Record<string, unknown>)) {
      if (CLAVES_SENSIBLES.test(clave)) continue;
      limpio[clave] = sanitizar(contenido);
    }
    return limpio;
  }
  return valor;
}

/**
 * Interceptor GLOBAL de auditoría.
 *
 * Comportamiento:
 *  - Si el endpoint NO está decorado con @Audit(), el request pasa sin tocarlo.
 *  - ANTES de ejecutar el handler captura el estado anterior de la entidad
 *    (si se conoce su id vía parámetro de ruta o body).
 *  - DESPUÉS de ejecutar el handler captura el estado nuevo (re-leyendo la
 *    entidad por su id; para creaciones usa el id de la respuesta) y escribe
 *    el RegistroAuditoria con usuarioId, acción, estados y metadatos.
 *  - El usuario se toma del JWT (request.user); en el login (endpoint público)
 *    se toma de la respuesta emitida por el handler.
 *  - Un fallo al escribir la auditoría NUNCA rompe la operación del negocio:
 *    se registra el error en el log y se devuelve la respuesta original.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler) {
    const metadata = this.reflector.get<AuditMetadata | undefined>(AUDIT_METADATA_KEY, context.getHandler());
    if (!metadata) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();

    // Identificador previo: normalmente el parámetro de ruta ':id' (actualizaciones, anulaciones, borrados).
    const idParam = metadata.idParam ?? 'id';
    const entidadIdPrevio: string | null =
      (request.params as Record<string, string> | undefined)?.[idParam] ??
      (request.body as Record<string, unknown> | undefined)?.[idParam] as string | undefined ??
      null;

    const estadoAnterior =
      entidadIdPrevio && metadata.tipoEntidad
        ? await this.capturarEstado(metadata.tipoEntidad, entidadIdPrevio)
        : null;

    const respuesta = await lastValueFrom(next.handle());

    try {
      await this.registrar(metadata, request, entidadIdPrevio, estadoAnterior, respuesta);
    } catch (error: unknown) {
      this.logger.error(
        `No fue posible registrar la auditoría "${metadata.accion}": ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return of(respuesta);
  }

  /** Lee la entidad por su tipo e identificador único; devuelve null si no existe/no está registrada. */
  private async capturarEstado(tipoEntidad: string, identificador: string): Promise<unknown> {
    const definicion = AUDIT_ENTIDADES[tipoEntidad];
    if (!definicion) return null;
    try {
      const delegado = (this.prisma as unknown as Record<
        string,
        { findUnique(args: { where: Record<string, string> }): Promise<unknown> }
      >)[definicion.modelo];
      return await delegado.findUnique({ where: { [definicion.claveUnica]: identificador } });
    } catch {
      return null;
    }
  }

  private async registrar(
    metadata: AuditMetadata,
    request: Record<string, unknown> & { user?: { id?: string }; method?: string; url?: string; body?: unknown },
    entidadIdPrevio: string | null,
    estadoAnterior: unknown,
    respuesta: unknown,
  ): Promise<void> {
    const respuestaObj = (respuesta ?? {}) as Record<string, unknown>;
    const usuarioRespuesta = respuestaObj.usuario as Record<string, unknown> | undefined;

    // Usuario actuante: JWT en request.user, o el usuario recién autenticado en el login.
    const usuarioId: string | undefined = request.user?.id ?? (usuarioRespuesta?.id as string | undefined);
    if (!usuarioId) {
      this.logger.warn(`Auditoría "${metadata.accion}" omitida: no fue posible identificar al usuario actuante.`);
      return;
    }

    // Identificador definitivo: el previo (ruta) o el de la respuesta (creaciones).
    const entidadId: string | null =
      entidadIdPrevio ?? ((respuestaObj.id as string | undefined) ?? null);

    const estadoNuevo =
      entidadId && metadata.tipoEntidad
        ? await this.capturarEstado(metadata.tipoEntidad, entidadId)
        : respuesta;

    await this.prisma.registroAuditoria.create({
      data: {
        usuarioId,
        accion: metadata.accion,
        tipoEntidad: metadata.tipoEntidad ?? 'SISTEMA',
        entidadId: entidadId ?? 'N/A',
        estadoAnterior: JSON.stringify(sanitizar(estadoAnterior)),
        estadoNuevo: JSON.stringify(sanitizar(estadoNuevo)),
        metadatos: JSON.stringify(
          sanitizar({
            metodo: request.method,
            ruta: request.url,
            body: request.body,
          }),
        ),
      },
    });
  }
}
