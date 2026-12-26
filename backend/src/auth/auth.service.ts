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

import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Usuario } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { ActualizarUsuarioDto, CrearUsuarioDto, LoginDto } from './dto/auth.dto';
import { UsuarioAutenticado } from './decoradores';

/** Selección segura de campos de usuario: NUNCA se expone passwordHash. */
const USUARIO_SEGURO = {
  id: true,
  email: true,
  nombreCompleto: true,
  rol: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface RespuestaLogin {
  accessToken: string;
  usuario: {
    id: string;
    email: string;
    nombreCompleto: string;
    rol: string;
    activo: boolean;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<RespuestaLogin> {
    const usuario = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const passwordValida = await bcrypt.compare(dto.password, usuario.passwordHash);
    if (!passwordValida) {
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const accessToken = await this.jwt.signAsync({
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
    });

    return {
      accessToken,
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombreCompleto: usuario.nombreCompleto,
        rol: usuario.rol,
        activo: usuario.activo,
      },
    };
  }

  async perfil(usuarioAutenticado: UsuarioAutenticado) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioAutenticado.id },
      select: USUARIO_SEGURO,
    });
    if (!usuario) {
      throw new UnauthorizedException('La sesión ya no es válida.');
    }
    return usuario;
  }

  async registrar(dto: CrearUsuarioDto): Promise<Partial<Usuario>> {
    const existente = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (existente) {
      throw new ConflictException('Ya existe un usuario con ese correo electrónico.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    return this.prisma.usuario.create({
      data: {
        email: dto.email,
        passwordHash,
        nombreCompleto: dto.nombreCompleto,
        rol: dto.rol,
        activo: true,
      },
      select: USUARIO_SEGURO,
    });
  }

  async listar(): Promise<Partial<Usuario>[]> {
    return this.prisma.usuario.findMany({
      orderBy: { createdAt: 'asc' },
      select: USUARIO_SEGURO,
    });
  }

  async actualizar(
    id: string,
    dto: ActualizarUsuarioDto,
    usuarioAutenticado: UsuarioAutenticado,
  ): Promise<Partial<Usuario>> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) {
      throw new BadRequestException('El usuario indicado no existe.');
    }

    // Protección contra bloqueo accidental del propio administrador.
    if (id === usuarioAutenticado.id && dto.activo === false) {
      throw new BadRequestException('No puede desactivar su propio usuario.');
    }

    return this.prisma.usuario.update({
      where: { id },
      data: {
        ...(dto.rol !== undefined ? { rol: dto.rol } : {}),
        ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
      },
      select: USUARIO_SEGURO,
    });
  }
}
