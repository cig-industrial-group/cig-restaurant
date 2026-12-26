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

import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Prefijo global: la API queda expuesta en http://<host>:3000/api
  app.setGlobalPrefix('api');

  // CORS habilitado (necesario en desarrollo con Vite; en producción el proxy de Nginx es same-origin).
  app.enableCors({ origin: true, credentials: true });

  // Validación global de DTOs: se ignoran propiedades no declaradas (whitelist) y se transforman los payloads entrantes.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // Verificación temprana de variables obligatorias: fail-fast con un mensaje claro.
  if (!process.env.JWT_SECRET) {
    throw new Error(
      'La variable de entorno JWT_SECRET es obligatoria. Copie .env.example a .env y configure el valor antes de iniciar.',
    );
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`CIG RESTAURANT API iniciada en el puerto ${port} (prefijo /api).`);
}

void bootstrap();
