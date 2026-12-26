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

import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { SalesService } from './sales.service';
import { CrearVentaDto } from './dto/venta.dto';
import { Audit } from '../shared/audit/audit.decorator';
import { CurrentUser, Roles, UsuarioAutenticado } from '../auth/decoradores';

@Controller('ventas')
export class SalesController {
  constructor(private readonly ventas: SalesService) {}

  @Post()
  @Roles('CAJERO', 'GERENTE', 'ADMIN')
  @Audit('CREAR_VENTA', 'VENTA')
  crear(@Body() dto: CrearVentaDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.ventas.crear(dto, usuario);
  }

  @Post(':id/anular')
  @Roles('GERENTE', 'ADMIN')
  @Audit('ANULAR_VENTA', 'VENTA')
  anular(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.ventas.anular(id, usuario);
  }

  @Get()
  listar(
    @Query('estado') estado?: string,
    @Query('limite') limite?: string,
  ) {
    return this.ventas.listar(estado, Number(limite ?? 100));
  }

  @Get(':id')
  detalle(@Param('id') id: string) {
    return this.ventas.detalle(id);
  }
}
