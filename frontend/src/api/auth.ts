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

import { api } from './client';
import type { Rol, Usuario } from '../types';

export interface RespuestaLogin {
  accessToken: string;
  usuario: Usuario;
}

export interface CrearUsuarioPayload {
  email: string;
  password: string;
  nombreCompleto: string;
  rol: Rol;
}

export const authApi = {
  async login(email: string, password: string): Promise<RespuestaLogin> {
    const { data } = await api.post<RespuestaLogin>('/auth/login', { email, password });
    return data;
  },
  async perfil(): Promise<Usuario> {
    const { data } = await api.get<Usuario>('/auth/perfil');
    return data;
  },
  async listarUsuarios(): Promise<Usuario[]> {
    const { data } = await api.get<Usuario[]>('/auth/usuarios');
    return data;
  },
  async crearUsuario(payload: CrearUsuarioPayload): Promise<Usuario> {
    const { data } = await api.post<Usuario>('/auth/registro', payload);
    return data;
  },
  async actualizarUsuario(id: string, cambios: { rol?: Rol; activo?: boolean }): Promise<Usuario> {
    const { data } = await api.patch<Usuario>(`/auth/usuarios/${id}`, cambios);
    return data;
  },
};
