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
 * @version 1.0.0
 */

import { BadRequestException, Injectable } from '@nestjs/common';
import { Configuracion } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertConfiguracionDto } from './dto/configuracion.dto';

/** Clave canónica de la zona horaria de presentación. */
export const CLAVE_TIMEZONE = 'TIMEZONE';
/** UTC evita imponer la ubicación de una empresa o instalación. */
export const TIMEZONE_POR_DEFECTO = 'UTC';

<<<<<<< Updated upstream
=======
/**
 * Catálogo de ajustes configurables para una instalación.
 * La tabla Configuracion es global a la base de datos de esta instalación;
 * no representa aislamiento multiempresa dentro de una misma base de datos.
 */
export interface AjusteGlobal {
  clave: string;
  valorPorDefecto: string;
  etiqueta: string;
  descripcion: string;
  validar: (valor: string) => string;
}

/** Valida una zona horaria IANA sin excepciones silenciosas. */
function validarZonaHoraria(valor: string): string {
  const zona = valor.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zona });
  } catch {
    throw new BadRequestException(
      `"${valor}" no es una zona horaria IANA válida (por ejemplo, "UTC").`,
    );
  }
  return zona;
}

/** Mantiene las divisas admitidas por el modelo financiero actual. */
function validarMoneda(valor: string): string {
  const moneda = valor.trim().toUpperCase();
  if (moneda !== 'MXN' && moneda !== 'USD') {
    throw new BadRequestException('Divisa no admitida. Valores actualmente soportados: MXN y USD.');
  }
  return moneda;
}

/** Valida una tasa impositiva configurable (0 a 100, hasta 2 decimales). */
function validarTasaImpuestos(valor: string): string {
  const tasa = valor.trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(tasa)) {
    throw new BadRequestException(
      'La tasa de impuestos debe ser un porcentaje numérico entre 0 y 100.',
    );
  }
  if (Number(tasa) > 100) {
    throw new BadRequestException('La tasa de impuestos no puede exceder el 100%.');
  }
  return tasa;
}

/** Valida un umbral numérico entero de stock bajo. */
function validarUmbralStock(valor: string): string {
  const umbral = valor.trim();
  if (!/^\d{1,6}$/.test(umbral)) {
    throw new BadRequestException(
      'El umbral de stock bajo debe ser un número entero no negativo.',
    );
  }
  return umbral;
}

/**
 * Acepta una ruta relativa local o una URL HTTPS.
 * Se rechazan esquemas distintos de HTTPS, URLs con credenciales y rutas
 * protocol-relative para evitar destinos ambiguos o inseguros.
 */
function validarUrlLogo(valor: string): string {
  const url = valor.trim();
  if (url.length === 0) return '';
  if (url.length > 500) {
    throw new BadRequestException('La ruta o URL del logotipo no puede exceder 500 caracteres.');
  }

  if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) {
    return url;
  }

  try {
    const direccion = new URL(url);
    if (
      direccion.protocol !== 'https:' ||
      !direccion.hostname ||
      direccion.username.length > 0 ||
      direccion.password.length > 0
    ) {
      throw new Error('URL no permitida');
    }
    return url;
  } catch {
    throw new BadRequestException('El logotipo debe usar una ruta relativa local o una URL HTTPS válida.');
  }
}

export const AJUSTES_GLOBALES: AjusteGlobal[] = [
  {
    clave: 'BUSINESS_NAME',
    valorPorDefecto: '',
    etiqueta: 'Nombre del negocio',
    descripcion: 'Nombre comercial configurable para esta instalación.',
    validar: (v) => {
      const nombre = v.trim();
      if (nombre.length < 2 || nombre.length > 120) {
        throw new BadRequestException('El nombre del negocio debe tener entre 2 y 120 caracteres.');
      }
      return nombre;
    },
  },
  {
    clave: 'BUSINESS_LOGO_URL',
    valorPorDefecto: '',
    etiqueta: 'Logotipo del negocio',
    descripcion: 'Opcional: ruta relativa local o URL HTTPS del logotipo.',
    validar: validarUrlLogo,
  },
  {
    clave: 'TAX_RATE',
    valorPorDefecto: '',
    etiqueta: 'Tasa de impuestos (%)',
    descripcion: 'Porcentaje aplicable según la normativa y configuración de la instalación.',
    validar: validarTasaImpuestos,
  },
  {
    clave: 'DEFAULT_CURRENCY',
    valorPorDefecto: 'MXN',
    etiqueta: 'Divisa predeterminada',
    descripcion: 'Divisa inicial admitida por el modelo financiero actual (MXN o USD).',
    validar: validarMoneda,
  },
  {
    clave: 'RECEIPT_FOOTER',
    valorPorDefecto: 'Gracias por su preferencia. Vuelva pronto.',
    etiqueta: 'Pie del comprobante',
    descripcion: 'Mensaje configurable mostrado al pie de los comprobantes.',
    validar: (v) => v.trim().slice(0, 300),
  },
  {
    clave: 'LOW_STOCK_THRESHOLD',
    valorPorDefecto: '5',
    etiqueta: 'Umbral de stock bajo',
    descripcion: 'Cantidad global a partir de la cual se emiten alertas de stock bajo.',
    validar: validarUmbralStock,
  },
];

const AJUSTES_POR_CLAVE = new Map(AJUSTES_GLOBALES.map((a) => [a.clave, a]));

>>>>>>> Stashed changes
@Injectable()
export class ConfiguracionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
<<<<<<< Updated upstream
   * Configuración pública leída por el frontend AL ARRANCAR la aplicación:
   * se usa para formatear todas las fechas que ve el usuario, sin alterar
   * el almacenamiento (UTC) en la base de datos.
   */
  async configuracionPublica(): Promise<{ timezone: string }> {
    const config = await this.prisma.configuracion.findUnique({ where: { clave: CLAVE_TIMEZONE } });
    return { timezone: config?.valor ?? TIMEZONE_POR_DEFECTO };
=======
   * Configuración pública de presentación para esta instalación.
   * No incluye secretos ni valores internos de autenticación.
   */
  async configuracionPublica(): Promise<{
    timezone: string;
    businessName: string;
    businessLogoUrl: string;
    defaultCurrency: 'MXN' | 'USD';
    taxRate: string;
    receiptFooter: string;
    lowStockThreshold: string;
  }> {
    const claves = [CLAVE_TIMEZONE, ...AJUSTES_GLOBALES.map((a) => a.clave)];
    const registros = await this.prisma.configuracion.findMany({ where: { clave: { in: claves } } });
    const valores = new Map(registros.map((r) => [r.clave, r.valor]));

    const valorDe = (clave: string, porDefecto: string): string =>
      valores.get(clave) ?? AJUSTES_POR_CLAVE.get(clave)?.valorPorDefecto ?? porDefecto;

    const moneda = valorDe('DEFAULT_CURRENCY', 'MXN').toUpperCase();
    return {
      timezone: valores.get(CLAVE_TIMEZONE) ?? TIMEZONE_POR_DEFECTO,
      businessName: valorDe('BUSINESS_NAME', ''),
      businessLogoUrl: valorDe('BUSINESS_LOGO_URL', ''),
      // El esquema y los flujos de caja actuales están limitados a MXN/USD.
      defaultCurrency: moneda === 'USD' ? 'USD' : 'MXN',
      taxRate: valorDe('TAX_RATE', ''),
      receiptFooter: valorDe('RECEIPT_FOOTER', 'Gracias por su preferencia. Vuelva pronto.'),
      lowStockThreshold: valorDe('LOW_STOCK_THRESHOLD', '5'),
    };
>>>>>>> Stashed changes
  }

  async listar(): Promise<Configuracion[]> {
    return this.prisma.configuracion.findMany({ orderBy: { clave: 'asc' } });
  }

<<<<<<< Updated upstream
  async actualizar(clave: string, dto: UpsertConfiguracionDto): Promise<Configuracion> {
    if (clave === CLAVE_TIMEZONE) {
      this.validarZonaHoraria(dto.valor);
=======
  async listarAjustesGlobales(): Promise<Configuracion[]> {
    const registros = await this.prisma.configuracion.findMany({
      where: { clave: { in: AJUSTES_GLOBALES.map((a) => a.clave) } },
    });
    const existentes = new Map(registros.map((r) => [r.clave, r]));

    return AJUSTES_GLOBALES.map((ajuste) => {
      const registro = existentes.get(ajuste.clave);
      if (registro) return registro;
      return {
        id: `virtual:${ajuste.clave}`,
        clave: ajuste.clave,
        valor: ajuste.valorPorDefecto,
        descripcion: ajuste.descripcion,
      } satisfies Configuracion;
    });
  }

  async actualizar(clave: string, dto: UpsertConfiguracionDto): Promise<Configuracion> {
    if (clave === CLAVE_TIMEZONE) {
      dto.valor = validarZonaHoraria(dto.valor);
    } else if (AJUSTES_POR_CLAVE.has(clave)) {
      dto.valor = AJUSTES_POR_CLAVE.get(clave)!.validar(dto.valor);
>>>>>>> Stashed changes
    }
    return this.prisma.configuracion.upsert({
      where: { clave },
      create: { clave, valor: dto.valor, descripcion: dto.descripcion },
      update: {
        valor: dto.valor,
        ...(dto.descripcion !== undefined ? { descripcion: dto.descripcion } : {}),
      },
    });
  }

  /** Valida que la zona horaria exista según Intl (sin excepciones silenciosas). */
  private validarZonaHoraria(valor: string): void {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: valor });
    } catch {
      throw new BadRequestException(
        `"${valor}" no es una zona horaria válida (ej. "America/Tijuana", "America/Mexico_City", "UTC").`,
      );
    }
  }
}
