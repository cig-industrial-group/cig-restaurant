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

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
<<<<<<< Updated upstream
=======
import { Building2 } from 'lucide-react';
>>>>>>> Stashed changes
import { authApi } from '../api/auth';
import { configApi } from '../api/config';
import { useAuthStore } from '../stores/auth';
import { mensajeDeError } from '../lib/errores';

export function LoginPage(): JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const iniciarSesion = useAuthStore((s) => s.iniciarSesion);
  const navegar = useNavigate();
  const { data: configuracionPublica } = useQuery({
    queryKey: ['config-publica'],
    queryFn: () => configApi.publico(),
  });

  const nombreNegocio = configuracionPublica?.businessName.trim() || '';
  const logotipo = configuracionPublica?.businessLogoUrl.trim() || '';

  const enviar = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const respuesta = await authApi.login(email.trim(), password);
      iniciarSesion(respuesta.accessToken, respuesta.usuario);
      navegar('/', { replace: true });
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-brand-900 p-4">
      <div className="card w-full max-w-md p-8">
        <div className="mb-8 text-center">
<<<<<<< Updated upstream
          <div className="mb-3 text-5xl" aria-hidden="true">
            🍽️
          </div>
=======
          {logotipo ? (
            <img
              src={logotipo}
              alt={nombreNegocio ? `Logotipo de ${nombreNegocio}` : 'Identidad visual de CIG RESTAURANT'}
              className="mx-auto mb-3 h-16 w-16 rounded-xl object-contain"
            />
          ) : (
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-xl bg-brand-100 text-brand-600">
              <Building2 className="h-8 w-8" aria-hidden="true" />
            </div>
          )}
>>>>>>> Stashed changes
          <h1 className="text-2xl font-black tracking-wide text-slate-900">CIG RESTAURANT</h1>
          <p className="mt-1 text-sm font-semibold uppercase tracking-widest text-brand-600">
            Sistema de Gestión Integral
          </p>
          {nombreNegocio && (
            <p className="mt-2 text-sm font-medium text-slate-600">{nombreNegocio}</p>
          )}
          <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-brand-600">
            Acceso al sistema
          </p>
        </div>

        <form onSubmit={enviar} className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="label">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="label">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn-primary w-full py-2.5" disabled={cargando}>
            {cargando ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          © 2026-Presente Emmanuel Caballero De La Rosa · Todos los derechos reservados
        </p>
      </div>
    </div>
  );
}
