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
import type { Categoria, Producto } from '../types';

export interface VariantePayload {
  nombre: string;
  ajustePrecio: string;
  stockEspecifico: number;
}

export interface ModificadorPayload {
  nombre: string;
  precioAdicional: string;
}

export interface GrupoModificadorPayload {
  nombre: string;
  esObligatorio: boolean;
  maxSeleccion: number;
  modificadores: ModificadorPayload[];
}

export interface ProductoPayload {
  categoriaId: string;
  nombre: string;
  descripcion?: string;
  precioBaseMXN: string;
  costo: string;
  stockGeneral: number;
  tieneVariantes?: boolean;
  variantes?: VariantePayload[];
  gruposMod?: GrupoModificadorPayload[];
}

export const catalogoApi = {
  async categorias(soloActivas = false): Promise<Categoria[]> {
    const { data } = await api.get<Categoria[]>('/catalog/categorias', {
      params: soloActivas ? { soloActivas: 'true' } : {},
    });
    return data;
  },
  async crearCategoria(nombre: string): Promise<Categoria> {
    const { data } = await api.post<Categoria>('/catalog/categorias', { nombre });
    return data;
  },
  async actualizarCategoria(id: string, nombre: string): Promise<Categoria> {
    const { data } = await api.patch<Categoria>(`/catalog/categorias/${id}`, { nombre });
    return data;
  },
  async desactivarCategoria(id: string): Promise<Categoria> {
    const { data } = await api.delete<Categoria>(`/catalog/categorias/${id}`);
    return data;
  },
  async activarCategoria(id: string): Promise<Categoria> {
    const { data } = await api.patch<Categoria>(`/catalog/categorias/${id}/activar`);
    return data;
  },
  async productos(soloActivos = false): Promise<Producto[]> {
    const { data } = await api.get<Producto[]>('/catalog/productos', {
      params: soloActivos ? { soloActivos: 'true' } : {},
    });
    return data;
  },
  async crearProducto(payload: ProductoPayload): Promise<Producto> {
    const { data } = await api.post<Producto>('/catalog/productos', payload);
    return data;
  },
  async actualizarProducto(id: string, payload: ProductoPayload): Promise<Producto> {
    const { data } = await api.patch<Producto>(`/catalog/productos/${id}`, payload);
    return data;
  },
  async desactivarProducto(id: string): Promise<Producto> {
    const { data } = await api.delete<Producto>(`/catalog/productos/${id}`);
    return data;
  },
  async activarProducto(id: string): Promise<Producto> {
    const { data } = await api.patch<Producto>(`/catalog/productos/${id}/activar`);
    return data;
  },
};
