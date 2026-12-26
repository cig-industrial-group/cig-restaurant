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

import axios from 'axios';

/**
 * Instancia compartida de HTTP.
 *  - Desarrollo: baseURL relativa '/api' resuelta por el proxy de Vite.
 *  - Producción: la resuelve el proxy de Nginx dentro de Docker.
 */
export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

const CLAVE_AUTENTICACION = 'cig-auth';

interface SesionPersistida {
  state: { token: string | null };
}

api.interceptors.request.use((config) => {
  try {
    const crudo = localStorage.getItem(CLAVE_AUTENTICACION);
    if (crudo) {
      const sesion = JSON.parse(crudo) as SesionPersistida;
      if (sesion?.state?.token) {
        config.headers.Authorization = `Bearer ${sesion.state.token}`;
      }
    }
  } catch {
    // Storage corrupto: se continúa sin token.
  }
  return config;
});

api.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    // 401 → la sesión expiró o fue revocada: se limpia y se manda a login.
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      localStorage.removeItem(CLAVE_AUTENTICACION);
      if (!window.location.pathname.includes('/login')) {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);
