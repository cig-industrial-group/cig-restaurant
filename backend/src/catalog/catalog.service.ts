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

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Producto, Categoria } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ICatalogService,
  ItemVentaInput,
  ItemVentaResuelto,
  ModificadorResuelto,
} from './icatalog.service';
import {
  ActualizarCategoriaDto,
  CrearCategoriaDto,
  CrearProductoDto,
} from './dto/producto.dto';

/** Inclusión estándar de un producto con sus anidados. */
const INCLUSION_PRODUCTO = {
  categoria: true,
  variantes: true,
  gruposMod: { include: { modificadores: true } },
} satisfies Prisma.ProductoInclude;

type ProductoConAnidados = Prisma.ProductoGetPayload<{ include: typeof INCLUSION_PRODUCTO }>;

/**
 * Servicio del módulo Catalog: dueño del catálogo (categorías, productos,
 * variantes, grupos y modificadores) y del stock.
 *
 * Expone el contrato ICatalogService (validación de items al vender) para
 * que el módulo Sales lo consuma sin acoplarse a su implementación.
 */
@Injectable()
export class CatalogService implements ICatalogService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================================================
  // CONTRATO (ICatalogService) — consumido por el módulo Sales
  // ==========================================================================

  /**
   * Valida y congela los items de una venta:
   *  - El producto existe y está activo.
   *  - Si el producto maneja variantes, el item DEBE llevar una variante válida
   *    del producto (y si no maneja, no debe llevarla).
   *  - Los modificadores pertenecen a grupos del producto y se respetan las
   *    reglas de cada grupo (esObligatorio / maxSeleccion).
   *  - El stock disponible cubre la cantidad total pedida (agregando líneas
   *    repetidas del mismo producto/variante).
   * Devuelve los items con precio unitario congelado en MXN
   * (base + ajuste de variante + Σ precioAdicional de modificadores).
   */
  async resolverItemsVenta(items: ItemVentaInput[]): Promise<ItemVentaResuelto[]> {
    if (!items || items.length === 0) {
      throw new BadRequestException('La venta no contiene productos.');
    }

    const ids = [...new Set(items.map((i) => i.productoId))];
    const productos = await this.prisma.producto.findMany({
      where: { id: { in: ids }, activo: true },
      include: INCLUSION_PRODUCTO,
    });
    const porId = new Map<string, ProductoConAnidados>(productos.map((p) => [p.id, p]));

    interface ContextoItem {
      resuelto: ItemVentaResuelto;
      producto: ProductoConAnidados;
      varianteNombre: string | null;
    }
    const resueltos: ContextoItem[] = [];
    // Acumulado de cantidades por clave producto|variante para validar stock total.
    const acumulado = new Map<string, number>();

    for (const item of items) {
      const producto = porId.get(item.productoId);
      if (!producto) {
        throw new BadRequestException(
          `El producto ${item.productoId} no existe o está desactivado.`,
        );
      }

      let variante = null as (typeof producto.variantes)[number] | null;
      if (producto.tieneVariantes) {
        if (!item.varianteId) {
          throw new BadRequestException(
            `El producto "${producto.nombre}" requiere seleccionar una variante.`,
          );
        }
        variante = producto.variantes.find((v) => v.id === item.varianteId) ?? null;
        if (!variante) {
          throw new BadRequestException(
            `La variante indicada no pertenece al producto "${producto.nombre}".`,
          );
        }
      } else if (item.varianteId) {
        throw new BadRequestException(
          `El producto "${producto.nombre}" no maneja variantes.`,
        );
      }

      // Modificadores: validar pertenencia y reglas de grupo.
      const idsPedidos = [...new Set(item.modificadorIds ?? [])];
      const modsResueltos: ModificadorResuelto[] = [];
      for (const grupo of producto.gruposMod) {
        const seleccionados = idsPedidos.filter((id) =>
          grupo.modificadores.some((m) => m.id === id),
        );
        if (grupo.esObligatorio && seleccionados.length === 0) {
          throw new BadRequestException(
            `El grupo "${grupo.nombre}" del producto "${producto.nombre}" es obligatorio.`,
          );
        }
        if (seleccionados.length > grupo.maxSeleccion) {
          throw new BadRequestException(
            `El grupo "${grupo.nombre}" permite máximo ${grupo.maxSeleccion} selección(es).`,
          );
        }
      }
      for (const id of idsPedidos) {
        const mod = producto.gruposMod
          .flatMap((g) => g.modificadores)
          .find((m) => m.id === id);
        if (!mod) {
          throw new BadRequestException(
            `El modificador ${id} no pertenece al producto "${producto.nombre}".`,
          );
        }
        modsResueltos.push({
          id: mod.id,
          nombre: mod.nombre,
          precioAdicional: mod.precioAdicional,
        });
      }

      // Precio unitario congelado: base + ajuste de variante + modificadores.
      let precioUnitario = variante
        ? producto.precioBaseMXN.plus(variante.ajustePrecio)
        : producto.precioBaseMXN;
      for (const mod of modsResueltos) {
        precioUnitario = precioUnitario.plus(mod.precioAdicional);
      }
      precioUnitario = precioUnitario.toDecimalPlaces(2);

      const subtotal = precioUnitario.times(item.cantidad).toDecimalPlaces(2);

      const claveStock = `${producto.id}|${variante?.id ?? '-'}`;
      acumulado.set(claveStock, (acumulado.get(claveStock) ?? 0) + item.cantidad);

      resueltos.push({
        resuelto: {
          productoId: producto.id,
          varianteId: variante?.id ?? null,
          cantidad: item.cantidad,
          notas: item.notas?.trim() || null,
          modificadores: modsResueltos,
          precioUnitario,
          subtotal,
        },
        producto,
        varianteNombre: variante?.nombre ?? null,
      });
    }

    // Validación de stock (agregada por producto/variante).
    const stockYaValidado = new Set<string>();
    for (const contexto of resueltos) {
      const clave = `${contexto.resuelto.productoId}|${contexto.resuelto.varianteId ?? '-'}`;
      if (stockYaValidado.has(clave)) continue;
      stockYaValidado.add(clave);
      const pedido = acumulado.get(clave) ?? 0;

      if (contexto.resuelto.varianteId) {
        const variante = contexto.producto.variantes.find(
          (v) => v.id === contexto.resuelto.varianteId,
        );
        if (variante && variante.stockEspecifico < pedido) {
          throw new BadRequestException(
            `Stock insuficiente para la variante "${variante.nombre}" de "${contexto.producto.nombre}" (disponible: ${variante.stockEspecifico}, solicitado: ${pedido}).`,
          );
        }
      } else if (contexto.producto.stockGeneral < pedido) {
        throw new BadRequestException(
          `Stock insuficiente para "${contexto.producto.nombre}" (disponible: ${contexto.producto.stockGeneral}, solicitado: ${pedido}).`,
        );
      }
    }

    return resueltos.map((c) => c.resuelto);
  }

  // ==========================================================================
  // CATEGORÍAS
  // ==========================================================================

  async listarCategorias(soloActivas = false): Promise<Categoria[]> {
    return this.prisma.categoria.findMany({
      where: soloActivas ? { activo: true } : undefined,
      orderBy: { nombre: 'asc' },
    });
  }

  async crearCategoria(dto: CrearCategoriaDto): Promise<Categoria> {
    const existe = await this.prisma.categoria.findUnique({ where: { nombre: dto.nombre } });
    if (existe) {
      throw new ConflictException(`La categoría "${dto.nombre}" ya existe.`);
    }
    return this.prisma.categoria.create({ data: { nombre: dto.nombre, activo: true } });
  }

  async actualizarCategoria(id: string, dto: ActualizarCategoriaDto): Promise<Categoria> {
    await this.validarCategoriaExiste(id);
    return this.prisma.categoria.update({ where: { id }, data: { nombre: dto.nombre } });
  }

  /** Soft-delete de categoría (activo = false). */
  async desactivarCategoria(id: string): Promise<Categoria> {
    await this.validarCategoriaExiste(id);
    return this.prisma.categoria.update({ where: { id }, data: { activo: false } });
  }

  async activarCategoria(id: string): Promise<Categoria> {
    await this.validarCategoriaExiste(id);
    return this.prisma.categoria.update({ where: { id }, data: { activo: true } });
  }

  // ==========================================================================
  // PRODUCTOS
  // ==========================================================================

  async listarProductos(soloActivos = false): Promise<ProductoConAnidados[]> {
    return this.prisma.producto.findMany({
      where: soloActivos ? { activo: true } : undefined,
      include: INCLUSION_PRODUCTO,
      orderBy: [{ categoria: { nombre: 'asc' } }, { nombre: 'asc' }],
    });
  }

  async detalleProducto(id: string): Promise<ProductoConAnidados> {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      include: INCLUSION_PRODUCTO,
    });
    if (!producto) {
      throw new NotFoundException('El producto indicado no existe.');
    }
    return producto;
  }

  async crearProducto(dto: CrearProductoDto): Promise<ProductoConAnidados> {
    await this.validarCategoriaActiva(dto.categoriaId);

    const tieneVariantes = dto.tieneVariantes ?? (dto.variantes?.length ?? 0) > 0;
    if (tieneVariantes && (!dto.variantes || dto.variantes.length === 0)) {
      throw new BadRequestException(
        'Si el producto maneja variantes debe incluir al menos una.',
      );
    }

    return this.prisma.producto.create({
      data: {
        categoriaId: dto.categoriaId,
        nombre: dto.nombre,
        descripcion: dto.descripcion ?? null,
        precioBaseMXN: new Prisma.Decimal(dto.precioBaseMXN),
        costo: new Prisma.Decimal(dto.costo),
        stockGeneral: dto.stockGeneral,
        tieneVariantes,
        activo: true,
        variantes: dto.variantes?.length
          ? {
              create: dto.variantes.map((v) => ({
                nombre: v.nombre,
                ajustePrecio: new Prisma.Decimal(v.ajustePrecio),
                stockEspecifico: v.stockEspecifico,
              })),
            }
          : undefined,
        gruposMod: dto.gruposMod?.length
          ? {
              create: dto.gruposMod.map((g) => ({
                nombre: g.nombre,
                esObligatorio: g.esObligatorio,
                maxSeleccion: g.maxSeleccion,
                modificadores: {
                  create: g.modificadores.map((m) => ({
                    nombre: m.nombre,
                    precioAdicional: new Prisma.Decimal(m.precioAdicional),
                  })),
                },
              })),
            }
          : undefined,
      },
      include: INCLUSION_PRODUCTO,
    });
  }

  /**
   * Actualización completa: sustituye variantes y grupos de modificadores
   * (borrar + recrear) dentro de una transacción, conservando el id y el
   * estado de activación del producto.
   */
  async actualizarProducto(id: string, dto: CrearProductoDto): Promise<ProductoConAnidados> {
    await this.validarCategoriaActiva(dto.categoriaId);
    const actual = await this.prisma.producto.findUnique({ where: { id } });
    if (!actual) {
      throw new NotFoundException('El producto indicado no existe.');
    }

    const tieneVariantes = dto.tieneVariantes ?? (dto.variantes?.length ?? 0) > 0;
    if (tieneVariantes && (!dto.variantes || dto.variantes.length === 0)) {
      throw new BadRequestException(
        'Si el producto maneja variantes debe incluir al menos una.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.variante.deleteMany({ where: { productoId: id } });
      await tx.grupoModificador.deleteMany({ where: { productoId: id } });

      return tx.producto.update({
        where: { id },
        data: {
          categoriaId: dto.categoriaId,
          nombre: dto.nombre,
          descripcion: dto.descripcion ?? null,
          precioBaseMXN: new Prisma.Decimal(dto.precioBaseMXN),
          costo: new Prisma.Decimal(dto.costo),
          stockGeneral: dto.stockGeneral,
          tieneVariantes,
          variantes: dto.variantes?.length
            ? {
                create: dto.variantes.map((v) => ({
                  nombre: v.nombre,
                  ajustePrecio: new Prisma.Decimal(v.ajustePrecio),
                  stockEspecifico: v.stockEspecifico,
                })),
              }
            : undefined,
          gruposMod: dto.gruposMod?.length
            ? {
                create: dto.gruposMod.map((g) => ({
                  nombre: g.nombre,
                  esObligatorio: g.esObligatorio,
                  maxSeleccion: g.maxSeleccion,
                  modificadores: {
                    create: g.modificadores.map((m) => ({
                      nombre: m.nombre,
                      precioAdicional: new Prisma.Decimal(m.precioAdicional),
                    })),
                  },
                })),
              }
            : undefined,
        },
        include: INCLUSION_PRODUCTO,
      });
    });
  }

  /** Soft-delete de producto (activo = false). */
  async desactivarProducto(id: string): Promise<Producto> {
    const producto = await this.prisma.producto.findUnique({ where: { id } });
    if (!producto) {
      throw new NotFoundException('El producto indicado no existe.');
    }
    return this.prisma.producto.update({ where: { id }, data: { activo: false } });
  }

  async activarProducto(id: string): Promise<Producto> {
    const producto = await this.prisma.producto.findUnique({ where: { id } });
    if (!producto) {
      throw new NotFoundException('El producto indicado no existe.');
    }
    return this.prisma.producto.update({ where: { id }, data: { activo: true } });
  }

  // ==========================================================================
  // Privados
  // ==========================================================================

  private async validarCategoriaExiste(id: string): Promise<void> {
    const categoria = await this.prisma.categoria.findUnique({ where: { id } });
    if (!categoria) {
      throw new NotFoundException('La categoría indicada no existe.');
    }
  }

  private async validarCategoriaActiva(id: string): Promise<void> {
    const categoria = await this.prisma.categoria.findUnique({ where: { id } });
    if (!categoria || !categoria.activo) {
      throw new BadRequestException(
        'Debe seleccionar una categoría existente y activa para el producto.',
      );
    }
  }
}
