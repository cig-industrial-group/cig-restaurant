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
import { CashManagementService } from './cash-management.service';
import { AbrirCajaDto, CerrarCajaDto, RegistrarGastoDto } from './dto/caja.dto';
import { Audit } from '../shared/audit/audit.decorator';
import { CurrentUser, Roles, UsuarioAutenticado } from '../auth/decoradores';

@Controller('caja')
export class CashManagementController {
  constructor(private readonly caja: CashManagementService) {}

  /** Sesión abierta con resumen vivo (usada por la Vista Caja y por el POS para el tipo de cambio). */
  @Get('sesion-activa')
  sesionActiva() {
    return this.caja.getSesionActivaDetalle();
  }

  @Get('historial')
  historial(@Query('limite') limite?: string) {
    return this.caja.historial(Number(limite ?? 100));
  }

  @Get('historial/:id')
  detalleCierre(@Param('id') id: string) {
    return this.caja.detalleCierre(id);
  }

  @Post('apertura')
  @Roles('CAJERO', 'GERENTE', 'ADMIN')
  @Audit('ABRIR_CAJA', 'CIERRE_CAJA')
  abrir(@Body() dto: AbrirCajaDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.caja.abrirCaja(dto, usuario);
  }

  @Post('gasto')
  @Roles('CAJERO', 'GERENTE', 'ADMIN')
  @Audit('REGISTRAR_GASTO', 'GASTO_OPERATIVO')
  registrarGasto(@Body() dto: RegistrarGastoDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.caja.registrarGasto(dto, usuario);
  }

  @Post('cierre')
  @Roles('CAJERO', 'GERENTE', 'ADMIN')
  @Audit('CERRAR_CAJA', 'CIERRE_CAJA')
  cerrar(@Body() dto: CerrarCajaDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.caja.cerrarCaja(dto, usuario);
  }
}
