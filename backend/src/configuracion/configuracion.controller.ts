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

import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ConfiguracionService } from './configuracion.service';
import { UpsertConfiguracionDto } from './dto/configuracion.dto';
import { Audit } from '../shared/audit/audit.decorator';
import { Public } from '../auth/decoradores';
import { Roles } from '../auth/decoradores';

@Controller('configuracion')
export class ConfiguracionController {
  constructor(private readonly configuracion: ConfiguracionService) {}

  /** Público: el frontend lo consulta al iniciar para configurar zona horaria y ajustes globales. */
  @Public()
  @Get('publica')
  obtenerPublica() {
    return this.configuracion.configuracionPublica();
  }

  @Get()
  @Roles('ADMIN')
  listar() {
    return this.configuracion.listar();
  }

  /** Punto 5: ajustes globales del negocio (siempre devuelve las 6 claves requeridas). */
  @Get('ajustes')
  @Roles('ADMIN')
  listarAjustes() {
    return this.configuracion.listarAjustesGlobales();
  }

  @Put(':clave')
  @Roles('ADMIN')
  @Audit('ACTUALIZAR_CONFIGURACION', 'CONFIGURACION', { idParam: 'clave' })
  actualizar(@Param('clave') clave: string, @Body() dto: UpsertConfiguracionDto) {
    return this.configuracion.actualizar(clave, dto);
  }
}
