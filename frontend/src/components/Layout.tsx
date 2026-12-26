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
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
<<<<<<< Updated upstream
=======
import { Building2, ClipboardList, Coins, LogOut, Menu, Settings, ShoppingCart, Store, Users, X } from 'lucide-react';
import { configApi } from '../api/config';
>>>>>>> Stashed changes
import { useAuthStore } from '../stores/auth';
import { Toaster } from './Toaster';
import type { Rol } from '../types';

interface ItemNav {
  to: string;
  etiqueta: string;
  icono: string;
  roles: Rol[];
}

const NAVEGACION: ItemNav[] = [
  { to: '/', etiqueta: 'POS', icono: '🧾', roles: ['ADMIN', 'GERENTE', 'CAJERO'] },
  { to: '/ventas', etiqueta: 'Ventas', icono: '📋', roles: ['ADMIN', 'GERENTE', 'CAJERO', 'COCINA'] },
  { to: '/caja', etiqueta: 'Caja', icono: '💵', roles: ['ADMIN', 'GERENTE', 'CAJERO'] },
  { to: '/catalogo', etiqueta: 'Catálogo', icono: '📚', roles: ['ADMIN', 'GERENTE'] },
  { to: '/usuarios', etiqueta: 'Usuarios', icono: '👥', roles: ['ADMIN'] },
  { to: '/configuracion', etiqueta: 'Configuración', icono: '⚙️', roles: ['ADMIN'] },
];

<<<<<<< Updated upstream
/**
 * Layout principal: barra lateral en escritorio y cajón deslizante en móvil.
 * Los enlaces se filtran por rol del usuario autenticado.
 */
=======
>>>>>>> Stashed changes
export function Layout(): JSX.Element {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { usuario, cerrarSesion } = useAuthStore();
  const navegar = useNavigate();
  const { data: configuracionPublica } = useQuery({
    queryKey: ['config-publica'],
    queryFn: () => configApi.publico(),
  });

  const nombreNegocio = configuracionPublica?.businessName.trim() || '';
  const logotipo = configuracionPublica?.businessLogoUrl.trim() || '';

  const visibles = NAVEGACION.filter((item) => usuario && item.roles.includes(usuario.rol));

  const salir = (): void => {
    cerrarSesion();
    navegar('/login', { replace: true });
  };

  const marca = (
    <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
      {logotipo ? (
        <img
          src={logotipo}
          alt={nombreNegocio ? `Logotipo de ${nombreNegocio}` : 'Identidad visual de CIG RESTAURANT'}
          className="h-10 w-10 rounded-lg bg-white object-contain p-1"
        />
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600/20 text-brand-400">
          <Building2 className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-black tracking-wide text-white">CIG RESTAURANT</p>
        <p className="truncate text-[11px] font-semibold text-slate-300">
          {nombreNegocio || 'Sistema de Gestión Integral'}
        </p>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-brand-400">Punto de venta</p>
      </div>
    </div>
  );

  const enlaces = (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {visibles.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          onClick={() => setMenuAbierto(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
              isActive
                ? 'bg-brand-600 text-white shadow'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`
          }
        >
          <span aria-hidden="true">{item.icono}</span>
          {item.etiqueta}
        </NavLink>
      ))}
    </nav>
  );

<<<<<<< Updated upstream
  const marca = (
    <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
      <span className="text-2xl" aria-hidden="true">
        🍽️
      </span>
      <div>
        <p className="text-base font-black tracking-wide text-white">CIG</p>
        <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-400">Restaurant</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Barra superior (móvil) */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <span aria-hidden="true">🍽️</span>
          <span className="font-black tracking-wide text-white">CIG RESTAURANT</span>
=======
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3 md:hidden">
        <div className="flex min-w-0 items-center gap-2 text-white">
          {logotipo ? (
            <img src={logotipo} alt="" className="h-6 w-6 rounded object-contain" />
          ) : (
            <Building2 className="h-5 w-5 shrink-0 text-brand-400" aria-hidden="true" />
          )}
          <span className="truncate font-black tracking-wide">CIG RESTAURANT</span>
>>>>>>> Stashed changes
        </div>
        <button
          type="button"
          className="rounded-lg px-3 py-1.5 text-slate-200 hover:bg-slate-800"
          onClick={() => setMenuAbierto((v) => !v)}
          aria-label="Abrir menú"
        >
          ☰
        </button>
      </header>

      {menuAbierto && (
        <div className="fixed inset-0 z-30 md:hidden" onClick={() => setMenuAbierto(false)}>
          <div className="absolute inset-0 bg-slate-900/60" />
          <aside
            className="absolute bottom-0 left-0 top-0 flex w-64 flex-col bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            {marca}
            {enlaces}
          </aside>
        </div>
      )}

      <aside className="fixed bottom-0 left-0 top-0 z-30 hidden w-64 flex-col bg-slate-900 md:flex">
        {marca}
        {enlaces}
        <div className="border-t border-slate-800 p-4 text-xs text-slate-500">v1.0.0</div>
      </aside>

      <div className="flex min-h-screen flex-col md:pl-64">
        <header className="hidden items-center justify-end gap-4 border-b border-slate-200 bg-white px-6 py-3 md:flex">
          <div className="text-right">
            <p className="text-sm font-semibold text-slate-800">{usuario?.nombreCompleto}</p>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{usuario?.rol}</p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={salir}>
            Salir
          </button>
        </header>

        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      <Toaster />
    </div>
  );
}
