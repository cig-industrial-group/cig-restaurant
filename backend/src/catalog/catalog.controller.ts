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

import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import {
  ActualizarCategoriaDto,
  CrearCategoriaDto,
  CrearProductoDto,
} from './dto/producto.dto';
import { Audit } from '../shared/audit/audit.decorator';
import { Roles } from '../auth/decoradores';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogo: CatalogService) {}

  // ------------------------------ Categorías ------------------------------

  @Get('categorias')
  listarCategorias(@Query('soloActivas') soloActivas?: string) {
    return this.catalogo.listarCategorias(soloActivas === 'true');
  }

  @Post('categorias')
  @Roles('GERENTE', 'ADMIN')
  @Audit('CREAR_CATEGORIA', 'CATEGORIA')
  crearCategoria(@Body() dto: CrearCategoriaDto) {
    return this.catalogo.crearCategoria(dto);
  }

  @Patch('categorias/:id')
  @Roles('GERENTE', 'ADMIN')
  @Audit('ACTUALIZAR_CATEGORIA', 'CATEGORIA')
  actualizarCategoria(@Param('id') id: string, @Body() dto: ActualizarCategoriaDto) {
    return this.catalogo.actualizarCategoria(id, dto);
  }

  @Delete('categorias/:id')
  @Roles('GERENTE', 'ADMIN')
  @Audit('DESACTIVAR_CATEGORIA', 'CATEGORIA')
  desactivarCategoria(@Param('id') id: string) {
    return this.catalogo.desactivarCategoria(id);
  }

  @Patch('categorias/:id/activar')
  @Roles('GERENTE', 'ADMIN')
  @Audit('ACTIVAR_CATEGORIA', 'CATEGORIA')
  activarCategoria(@Param('id') id: string) {
    return this.catalogo.activarCategoria(id);
  }

  // ------------------------------ Productos ------------------------------

  @Get('productos')
  listarProductos(@Query('soloActivos') soloActivos?: string) {
    return this.catalogo.listarProductos(soloActivos === 'true');
  }

  @Get('productos/:id')
  detalleProducto(@Param('id') id: string) {
    return this.catalogo.detalleProducto(id);
  }

  @Post('productos')
  @Roles('GERENTE', 'ADMIN')
  @Audit('CREAR_PRODUCTO', 'PRODUCTO')
  crearProducto(@Body() dto: CrearProductoDto) {
    return this.catalogo.crearProducto(dto);
  }

  @Patch('productos/:id')
  @Roles('GERENTE', 'ADMIN')
  @Audit('ACTUALIZAR_PRODUCTO', 'PRODUCTO')
  actualizarProducto(@Param('id') id: string, @Body() dto: CrearProductoDto) {
    return this.catalogo.actualizarProducto(id, dto);
  }

  @Delete('productos/:id')
  @Roles('GERENTE', 'ADMIN')
  @Audit('DESACTIVAR_PRODUCTO', 'PRODUCTO')
  desactivarProducto(@Param('id') id: string) {
    return this.catalogo.desactivarProducto(id);
  }

  @Patch('productos/:id/activar')
  @Roles('GERENTE', 'ADMIN')
  @Audit('ACTIVAR_PRODUCTO', 'PRODUCTO')
  activarProducto(@Param('id') id: string) {
    return this.catalogo.activarProducto(id);
  }
}
