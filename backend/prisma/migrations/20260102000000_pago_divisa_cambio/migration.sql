-- CIG RESTAURANT - Sistema de Gestión Integral
-- Copyright (c) 2026-Presente Emmanuel Caballero De La Rosa. Todos los derechos reservados.
-- Ubicación: Tijuana, Baja California, México.
-- Contacto: caballeroemanuel966@gmail.com | emmanuel@emmanuel-mx.com
--
-- ADVERTENCIA LEGAL DE PROPIEDAD EXCLUSIVA:
-- El uso de la denominación "CIG" o cualquier mención a esta organización no figura en una cesión directa de derechos.
-- Emmanuel Caballero De La Rosa es el único y absoluto propietario de todos los derechos de autor, propiedad intelectual
-- y activos derivados de este sistema. Cualquier transferencia solo es posible mediante procesos legales aplicables.
-- El uso, copia, modificación o distribución no autorizada está estrictamente prohibida.
--
-- @version 0.0.2-BETA
-- Agrega la moneda asociada a cada registro de pago.
ALTER TABLE "PagoVenta"
ADD COLUMN "moneda" "Moneda" NOT NULL DEFAULT 'MXN';

-- Registra el monto recibido y el cambio correspondiente.
ALTER TABLE "PagoVenta"
ADD COLUMN "montoRecibido" DECIMAL(10,2) NOT NULL DEFAULT 0;

ALTER TABLE "PagoVenta"
ADD COLUMN "cambio" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Conserva los valores históricos sin alterar el monto cobrado.
UPDATE "PagoVenta"
SET
  "montoRecibido" = "montoPagado",
  "cambio" = 0;
