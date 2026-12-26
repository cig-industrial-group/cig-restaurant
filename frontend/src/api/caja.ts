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
import type { CierreCajaHistorial, GastoOperativoConUsuario, Moneda, SesionCaja } from '../types';

export interface AbrirCajaPayload {
  aperturaMXN: string;
  aperturaUSD: string;
  tipoCambioDia: string;
}

export interface RegistrarGastoPayload {
  descripcion: string;
  monto: string;
  moneda: Moneda;
}

export interface CerrarCajaPayload {
  efectivoRealMXN: string;
  efectivoRealUSD: string;
  notasCierre?: string;
  contrasenaGerente?: string;
}

export const cajaApi = {
  /** Sesión abierta con resumen vivo; null si la caja está cerrada. */
  async sesionActiva(): Promise<SesionCaja | null> {
    const { data } = await api.get<SesionCaja | null>('/caja/sesion-activa');
    return data;
  },
  async abrir(payload: AbrirCajaPayload): Promise<CierreCajaHistorial> {
    const { data } = await api.post<CierreCajaHistorial>('/caja/apertura', payload);
    return data;
  },
  async registrarGasto(payload: RegistrarGastoPayload): Promise<GastoOperativoConUsuario> {
    const { data } = await api.post<GastoOperativoConUsuario>('/caja/gasto', payload);
    return data;
  },
  async cerrar(payload: CerrarCajaPayload): Promise<CierreCajaHistorial> {
    const { data } = await api.post<CierreCajaHistorial>('/caja/cierre', payload);
    return data;
  },
  async historial(): Promise<CierreCajaHistorial[]> {
    const { data } = await api.get<CierreCajaHistorial[]>('/caja/historial');
    return data;
  },
};
