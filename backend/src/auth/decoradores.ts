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

import { createParamDecorator, SetMetadata } from '@nestjs/common';

/** Roles del sistema (espejo del enum Prisma.Rol, como literales de string). */
export type RolNombre = 'ADMIN' | 'GERENTE' | 'CAJERO' | 'COCINA';

/** Usuario autenticado disponible en request.user tras pasar el JwtAuthGuard. */
export interface UsuarioAutenticado {
  id: string;
  email: string;
  rol: RolNombre;
  nombreCompleto: string;
}

export const PUBLIC_KEY = 'cig:publico';
export const ROLES_KEY = 'cig:roles';

/**
 * Marca un endpoint como público (sin autenticación JWT).
 * Se usa en el login y en la configuración pública inicial.
 */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

/**
 * Restringe el endpoint a los roles indicados. Si no se declara, cualquier
 * usuario autenticado puede acceder.
 *
 * @example
 * @Roles('GERENTE', 'ADMIN')
 */
export const Roles = (...roles: RolNombre[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Inyecta el usuario autenticado (request.user) en el handler.
 *
 * @example
 * @CurrentUser() usuario: UsuarioAutenticado
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: { switchToHttp: () => { getRequest: () => { user?: UsuarioAutenticado } } }): UsuarioAutenticado => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as UsuarioAutenticado;
  },
);
