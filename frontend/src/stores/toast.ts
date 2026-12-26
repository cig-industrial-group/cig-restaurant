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

import { create } from 'zustand';

export type TipoToast = 'exito' | 'error' | 'info';

export interface Toast {
  id: number;
  tipo: TipoToast;
  mensaje: string;
}

interface ToastState {
  toasts: Toast[];
  mostrar: (tipo: TipoToast, mensaje: string) => void;
  cerrar: (id: number) => void;
}

let contadorToasts = 0;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  mostrar: (tipo, mensaje) => {
    const id = ++contadorToasts;
    set((state) => ({ toasts: [...state.toasts, { id, tipo, mensaje }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  cerrar: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

/** Helpers de conveniencia. */
export const notificarExito = (mensaje: string) => useToastStore.getState().mostrar('exito', mensaje);
export const notificarError = (mensaje: string) => useToastStore.getState().mostrar('error', mensaje);
export const notificarInfo = (mensaje: string) => useToastStore.getState().mostrar('info', mensaje);
