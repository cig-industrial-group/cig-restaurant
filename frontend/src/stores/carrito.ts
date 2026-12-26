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
import type { Modificador, Producto, Variante } from '../types';
import { aCentavos } from '../lib/dinero';

/** Modificador elegido para una línea del carrito. */
export interface ModificadorCarrito {
  id: string;
  nombre: string;
  precioAdicionalCents: number;
}

/**
 * Línea del carrito: congela la configuración elegida (variante +
 * modificadores) y el precio unitario resultante en CENTAVOS.
 * Dos líneas con la misma configuración se fusionan (cantidad +1).
 */
export interface ItemCarrito {
  key: string;
  productoId: string;
  nombreProducto: string;
  varianteId: string | null;
  nombreVariante: string | null;
  ajusteVarianteCents: number;
  modificadores: ModificadorCarrito[];
  precioUnitarioCents: number;
  cantidad: number;
  notas: string | null;
}

interface CarritoState {
  items: ItemCarrito[];
  agregar: (
    producto: Producto,
    variante: Variante | null,
    modificadores: Modificador[],
    notas?: string | null,
    cantidad?: number,
  ) => void;
  cambiarCantidad: (key: string, delta: number) => void;
  quitar: (key: string) => void;
  vaciar: () => void;
}

function claveItem(productoId: string, varianteId: string | null, modificadorIds: string[], notas: string | null): string {
  return [productoId, varianteId ?? '-', [...modificadorIds].sort().join(','), encodeURIComponent(notas ?? '')].join('::');
}

export const useCarritoStore = create<CarritoState>((set) => ({
  items: [],

  agregar: (producto, variante, modificadores, notas = null, cantidad = 1) =>
    set((state) => {
      const base = aCentavos(producto.precioBaseMXN) ?? 0;
      const ajuste = variante ? aCentavos(variante.ajustePrecio) ?? 0 : 0;
      const mods: ModificadorCarrito[] = modificadores.map((m) => ({
        id: m.id,
        nombre: m.nombre,
        precioAdicionalCents: aCentavos(m.precioAdicional) ?? 0,
      }));
      const precioUnitarioCents = base + ajuste + mods.reduce((acc, m) => acc + m.precioAdicionalCents, 0);
      const notasNormalizadas = notas?.trim() ? notas.trim() : null;
      const key = claveItem(
        producto.id,
        variante?.id ?? null,
        mods.map((m) => m.id),
        notasNormalizadas,
      );

      const existente = state.items.find((item) => item.key === key);
      if (existente) {
        return {
          items: state.items.map((item) =>
            item.key === key ? { ...item, cantidad: item.cantidad + cantidad } : item,
          ),
        };
      }
      return {
        items: [
          ...state.items,
          {
            key,
            productoId: producto.id,
            nombreProducto: producto.nombre,
            varianteId: variante?.id ?? null,
            nombreVariante: variante?.nombre ?? null,
            ajusteVarianteCents: ajuste,
            modificadores: mods,
            precioUnitarioCents,
            cantidad,
            notas: notasNormalizadas,
          },
        ],
      };
    }),

  cambiarCantidad: (key, delta) =>
    set((state) => ({
      items: state.items
        .map((item) => (item.key === key ? { ...item, cantidad: item.cantidad + delta } : item))
        .filter((item) => item.cantidad > 0),
    })),

  quitar: (key) => set((state) => ({ items: state.items.filter((item) => item.key !== key) })),

  vaciar: () => set({ items: [] }),
}));

/** Total del carrito en centavos MXN (los precios del catálogo son MXN). */
export function totalCarritoCents(items: ItemCarrito[]): number {
  return items.reduce((acc, item) => acc + item.precioUnitarioCents * item.cantidad, 0);
}
