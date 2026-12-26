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

import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { AuthService, RespuestaLogin } from './auth.service';
import { LoginDto } from './dto/auth.dto';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './dto/auth.dto';
import { CurrentUser, Public, Roles, UsuarioAutenticado } from './decoradores';
import { Audit } from '../shared/audit/audit.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  @Audit('INICIO_SESION')
  login(@Body() dto: LoginDto): Promise<RespuestaLogin> {
    return this.auth.login(dto);
  }

  @Get('perfil')
  perfil(@CurrentUser() usuario: UsuarioAutenticado) {
    return this.auth.perfil(usuario);
  }

  @Post('registro')
  @Roles('ADMIN')
  @Audit('CREAR_USUARIO', 'USUARIO')
  registrar(@Body() dto: CrearUsuarioDto) {
    return this.auth.registrar(dto);
  }

  @Get('usuarios')
  @Roles('ADMIN')
  listarUsuarios() {
    return this.auth.listar();
  }

  @Patch('usuarios/:id')
  @Roles('ADMIN')
  @Audit('ACTUALIZAR_USUARIO', 'USUARIO')
  actualizarUsuario(
    @Param('id') id: string,
    @Body() dto: ActualizarUsuarioDto,
    @CurrentUser() usuario: UsuarioAutenticado,
  ) {
    return this.auth.actualizar(id, dto, usuario);
  }
}
