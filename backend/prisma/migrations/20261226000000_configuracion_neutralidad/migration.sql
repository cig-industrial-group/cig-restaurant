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

-- Retira únicamente los valores de identidad y logotipo que fueron insertados
-- como valores predeterminados por versiones anteriores. Los valores
-- personalizados diferentes se conservan sin modificación.
UPDATE "Configuracion"
SET
  "valor" = '',
  "descripcion" = 'Nombre comercial configurable para esta instalación.'
WHERE "clave" = 'BUSINESS_NAME'
  AND "valor" = 'CIG RESTAURANT';

UPDATE "Configuracion"
SET
  "valor" = '',
  "descripcion" = 'Opcional: ruta relativa local o URL HTTPS del logotipo.'
WHERE "clave" = 'BUSINESS_LOGO_URL'
  AND "valor" = '/logo.png';
