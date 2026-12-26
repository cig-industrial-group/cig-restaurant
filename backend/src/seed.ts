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

/**
 * Seed idempotente de inicialización.
 *
<<<<<<< Updated upstream
 * Se ejecuta automáticamente al iniciar el contenedor del backend (después de
 * `prisma migrate deploy`). Crea:
 *   1. El usuario ADMINISTRADOR inicial (ADMIN_EMAIL / ADMIN_PASSWORD).
 *   2. La configuración TIMEZONE con el valor por defecto 'America/Tijuana'.
 *
 * Es seguro ejecutarlo varias veces: si el usuario ya existe, no se modifica.
=======
 * En una instalación nueva, ADMIN_EMAIL y ADMIN_PASSWORD deben ser definidos
 * expresamente por el operador. No existen cuentas ni contraseñas predeterminadas.
 *
 * En instalaciones ya inicializadas, si no se proporcionó ADMIN_EMAIL se
 * comprueba la existencia de al menos un administrador. Esto permite retirar
 * las credenciales temporales del archivo .env después del primer arranque.
 *
 * Los registros existentes nunca se sobrescriben durante el seed.
>>>>>>> Stashed changes
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

function validarCorreo(email: string): void {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL no contiene una dirección de correo válida.');
  }
}

function validarPasswordInicial(password: string): void {
  const longitud = Buffer.byteLength(password, 'utf8');
  if (longitud < 16 || longitud > 72) {
    throw new Error('ADMIN_PASSWORD debe tener entre 16 y 72 bytes UTF-8 para cumplir la política de credenciales.');
  }
}

async function main(): Promise<void> {
  const emailConfigurado = process.env.ADMIN_EMAIL?.trim();
  if (emailConfigurado) {
    validarCorreo(emailConfigurado);
  }

  const adminExistente = emailConfigurado
    ? await prisma.usuario.findUnique({ where: { email: emailConfigurado } })
    : await prisma.usuario.findFirst({ where: { rol: 'ADMIN' }, orderBy: { createdAt: 'asc' } });

  if (!adminExistente) {
    if (!emailConfigurado) {
      throw new Error('No existe un administrador. Defina ADMIN_EMAIL y ADMIN_PASSWORD para crear la cuenta inicial.');
    }

    const password = process.env.ADMIN_PASSWORD;
    if (!password) {
      throw new Error('ADMIN_PASSWORD es obligatoria para crear el administrador inicial.');
    }
    validarPasswordInicial(password);

    await prisma.usuario.create({
      data: {
        email: emailConfigurado,
        passwordHash: await bcrypt.hash(password, 10),
        nombreCompleto: 'Administrador inicial',
        rol: 'ADMIN',
      },
    });
    console.log('[SEED] Usuario administrador inicial creado.');
    console.log('[SEED] La contraseña fue procesada; no se registra en los logs.');
  } else {
    console.log('[SEED] Se verificó un administrador existente; no se modificaron sus credenciales.');
  }

  await prisma.configuracion.upsert({
    where: { clave: 'TIMEZONE' },
    create: {
      clave: 'TIMEZONE',
      valor: 'UTC',
      descripcion: 'Zona horaria de presentación configurada para esta instalación.',
    },
    update: {},
  });
<<<<<<< Updated upstream
  console.log('[SEED] Configuración TIMEZONE verificada (valor por defecto America/Tijuana).');
=======
  console.log('[SEED] Configuración de zona horaria verificada.');

  for (const ajuste of AJUSTES_GLOBALES) {
    await prisma.configuracion.upsert({
      where: { clave: ajuste.clave },
      create: {
        clave: ajuste.clave,
        valor: ajuste.valorPorDefecto,
        descripcion: ajuste.descripcion,
      },
      update: {},
    });
  }

  console.log('[SEED] Ajustes de configuración verificados sin sobrescribir valores existentes.');
>>>>>>> Stashed changes
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error('[SEED] Error:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
