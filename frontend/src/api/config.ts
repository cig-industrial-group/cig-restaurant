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
import type { ConfiguracionItem } from '../types';

/** Ajustes globales públicos que el frontend lee al arrancar (Punto 5). */
export interface ConfigPublica {
  timezone: string;
  businessName: string;
  businessLogoUrl: string;
  defaultCurrency: 'MXN' | 'USD';
  taxRate: string;
  receiptFooter: string;
  lowStockThreshold: string;
}

export const configApi = {
  /** Público: lo llama el bootstrap de la app para fijar zona horaria y branding. */
  async publico(): Promise<ConfigPublica> {
    const { data } = await api.get<ConfigPublica>('/configuracion/publica');
    return data;
  },
  async listar(): Promise<ConfiguracionItem[]> {
    const { data } = await api.get<ConfiguracionItem[]>('/configuracion');
    return data;
  },
  /** Punto 5: ajustes globales del negocio (las 6 claves requeridas). */
  async ajustes(): Promise<ConfiguracionItem[]> {
    const { data } = await api.get<ConfiguracionItem[]>('/configuracion/ajustes');
    return data;
  },
  async actualizar(clave: string, valor: string): Promise<ConfiguracionItem> {
    const { data } = await api.put<ConfiguracionItem>(`/configuracion/${clave}`, { valor });
    return data;
  },
};
