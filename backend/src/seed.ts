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
 * Se ejecuta automáticamente al iniciar el contenedor del backend (después de
 * `prisma migrate deploy`). Crea:
 *   1. El usuario ADMINISTRADOR inicial (ADMIN_EMAIL / ADMIN_PASSWORD).
 *   2. La configuración TIMEZONE con el valor por defecto 'America/Tijuana'.
 *
 * Es seguro ejecutarlo varias veces: si el usuario ya existe, no se modifica.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL ?? 'admin@cigrestaurant.local';
  const password = process.env.ADMIN_PASSWORD ?? 'CambialaEnElPrimerAcceso.2026';

  const adminExistente = await prisma.usuario.findUnique({ where: { email } });
  if (!adminExistente) {
    await prisma.usuario.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 10),
        nombreCompleto: 'Administrador del Sistema',
        rol: 'ADMIN',
      },
    });
    console.log(`[SEED] Usuario administrador creado: ${email}`);
    console.log('[SEED] IMPORTANTE: cambie esta contraseña en cuanto inicie sesión.');
  } else {
    console.log(`[SEED] El usuario administrador ya existe (${email}); no se modificó.`);
  }

  await prisma.configuracion.upsert({
    where: { clave: 'TIMEZONE' },
    create: {
      clave: 'TIMEZONE',
      valor: 'America/Tijuana',
      descripcion: 'Zona horaria operativa del restaurante (usada por el frontend para formatear fechas).',
    },
    update: {},
  });
  console.log('[SEED] Configuración TIMEZONE verificada (valor por defecto America/Tijuana).');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error('[SEED] Error:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
