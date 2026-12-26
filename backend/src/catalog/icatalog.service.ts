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

import { Prisma } from '@prisma/client';

/**
 * CONTRATO del módulo de catálogo.
 *
 * El módulo Sales lo consume (vía inyección del token ICATALOG_SERVICE) para
 * validar stock y CONGELAR precios al momento de vender, sin acoplarse a la
 * implementación concreta del módulo Catalog.
 */

/** Item de venta tal como lo pide el POS al backend. */
export interface ItemVentaInput {
  productoId: string;
  varianteId?: string;
  cantidad: number;
  notas?: string;
  modificadorIds?: string[];
}

/** Modificador resuelto con precio congelado para la venta en curso. */
export interface ModificadorResuelto {
  id: string;
  nombre: string;
  precioAdicional: Prisma.Decimal;
}

/** Item validado, con precio unitario congelado (base + variante + modificadores). */
export interface ItemVentaResuelto {
  productoId: string;
  varianteId: string | null;
  cantidad: number;
  notas: string | null;
  modificadores: ModificadorResuelto[];
  precioUnitario: Prisma.Decimal;
  subtotal: Prisma.Decimal;
}

/** Interfaz de servicio (contrato) expuesta por el módulo Catalog. */
export interface ICatalogService {
  /**
   * Valida los items de una venta (existencia, activo, variante correcta,
   * reglas de grupos de modificadores, stock disponible) y devuelve los
   * items con precios congelados en MXN.
   * Lanza BadRequestException si algo no es válido.
   */
  resolverItemsVenta(items: ItemVentaInput[]): Promise<ItemVentaResuelto[]>;
}

/** Token de inyección del contrato. */
export const ICATALOG_SERVICE = Symbol('ICatalogService');
