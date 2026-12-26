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

import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { configApi } from './api/config';
import { authApi } from './api/auth';
import { setZonaHoraria } from './lib/fecha';
import { useAuthStore } from './stores/auth';
import { Layout } from './components/Layout';
import { RequireAuth, RequireRole } from './components/guards';
import { LoginPage } from './pages/Login';
import { PosPage } from './pages/Pos';
import { VentasPage } from './pages/Ventas';
import { CajaPage } from './pages/Caja';
import { CatalogoPage } from './pages/Catalogo';
import { UsuariosPage } from './pages/Usuarios';
import { ConfiguracionPage } from './pages/Configuracion';

/**
 * Bootstrap de configuración inicial:
 * 1. Consulta /configuracion/publica y fija la zona horaria de presentación
 *    (todas las fechas mostradas se formatean con ella).
 * 2. Si hay sesión guardada, refresca el perfil (rol/estado actualizados).
 */
function useArranque(): void {
  const { data: configPublica } = useQuery({
    queryKey: ['config-publica'],
    queryFn: () => configApi.publico(),
    staleTime: Infinity,
  });

  const { token, actualizarUsuario, cerrarSesion } = useAuthStore();

  useEffect(() => {
    if (configPublica?.timezone) {
      setZonaHoraria(configPublica.timezone);
    }
    if (configPublica) {
      const nombreNegocio = configPublica.businessName.trim();
      document.title = nombreNegocio
        ? `${nombreNegocio} | CIG RESTAURANT`
        : 'CIG RESTAURANT';
    }
  }, [configPublica]);

  useEffect(() => {
    if (!token) return;
    authApi
      .perfil()
      .then(actualizarUsuario)
      .catch(() => cerrarSesion());
  }, [token, actualizarUsuario, cerrarSesion]);
}

export default function App(): JSX.Element {
  useArranque();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<PosPage />} />
          <Route path="ventas" element={<VentasPage />} />
          <Route path="caja" element={<CajaPage />} />
          <Route path="catalogo" element={<CatalogoPage />} />
          <Route element={<RequireRole roles={['ADMIN']} />}>
            <Route path="usuarios" element={<UsuariosPage />} />
            <Route path="configuracion" element={<ConfiguracionPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
