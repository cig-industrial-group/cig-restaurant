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
import type { MetodoPago, Moneda, Venta } from '../types';

export interface ItemVentaPayload {
  productoId: string;
  varianteId?: string;
  cantidad: number;
  notas?: string;
  modificadorIds?: string[];
}

export interface PagoPayload {
  metodo: MetodoPago;
  /** Divisa independiente de este pago (Punto 1). */
  moneda: Moneda;
  /** Monto requerido/cargado a este método, en la divisa del pago. */
  monto: string;
  /** Monto que el cliente entregó en la divisa del pago (Punto 2). */
  montoRecibido?: string;
  codigoAutorizacion?: string;
  folioOperacion?: string;
}

export interface CrearVentaPayload {
  moneda: Moneda;
  items: ItemVentaPayload[];
  pagos: PagoPayload[];
}

export const ventasApi = {
  async listar(params: { estado?: string; limite?: number } = {}): Promise<{
    ventas: Venta[];
    total: number;
  }> {
    const { data } = await api.get<{ ventas: Venta[]; total: number }>('/ventas', { params });
    return data;
  },
  async detalle(id: string): Promise<Venta> {
    const { data } = await api.get<Venta>(`/ventas/${id}`);
    return data;
  },
  async crear(payload: CrearVentaPayload): Promise<Venta> {
    const { data } = await api.post<Venta>('/ventas', payload);
    return data;
  },
  async anular(id: string): Promise<Venta> {
    const { data } = await api.post<Venta>(`/ventas/${id}/anular`, {});
    return data;
  },
};
