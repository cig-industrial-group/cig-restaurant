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

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Users } from 'lucide-react';
import { authApi } from '../api/auth';
import type { Rol, Usuario } from '../types';
import { fecha } from '../lib/fecha';
import { mensajeDeError } from '../lib/errores';
import { Modal } from '../components/Modal';
import { notificarError, notificarExito } from '../stores/toast';
import { useAuthStore } from '../stores/auth';

const ROLES: Rol[] = ['ADMIN', 'GERENTE', 'CAJERO', 'COCINA'];

/** Vista Usuarios (solo ADMIN): listado, alta y activar/desactivar. */
export function UsuariosPage(): JSX.Element {
  const yo = useAuthStore((s) => s.usuario);
  const queryClient = useQueryClient();
  const [modalAbierto, setModalAbierto] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [rol, setRol] = useState<Rol>('CAJERO');
  const [error, setError] = useState<string | null>(null);

  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => authApi.listarUsuarios(),
  });

  const crear = useMutation({
    mutationFn: () =>
      authApi.crearUsuario({ email: email.trim(), password, nombreCompleto: nombreCompleto.trim(), rol }),
    onSuccess: () => {
      notificarExito('Usuario creado.');
      setEmail('');
      setPassword('');
      setNombreCompleto('');
      setRol('CAJERO');
      setModalAbierto(false);
      void queryClient.invalidateQueries({ queryKey: ['usuarios'] });
    },
    onError: (err) => setError(mensajeDeError(err)),
  });

  const alternar = useMutation({
    mutationFn: (usuario: Usuario) => authApi.actualizarUsuario(usuario.id, { activo: !usuario.activo }),
    onSuccess: () => {
      notificarExito('Estado del usuario actualizado.');
      void queryClient.invalidateQueries({ queryKey: ['usuarios'] });
    },
    onError: (err) => notificarError(mensajeDeError(err)),
  });

  const cambiarRol = useMutation({
    mutationFn: ({ usuario, nuevoRol }: { usuario: Usuario; nuevoRol: Rol }) =>
      authApi.actualizarUsuario(usuario.id, { rol: nuevoRol }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['usuarios'] });
    },
    onError: (err) => notificarError(mensajeDeError(err)),
  });

  const guardar = (e: React.FormEvent): void => {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Correo electrónico inválido.');
      return;
    }
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nombreCompleto.trim().length < 3) {
      setError('El nombre completo debe tener al menos 3 caracteres.');
      return;
    }
    crear.mutate();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Users className="h-5 w-5" aria-hidden="true" />
          Usuarios
        </h1>
        <button type="button" className="btn btn-primary" onClick={() => setModalAbierto(true)}>
          <UserPlus className="h-5 w-5" aria-hidden="true" />
          Nuevo usuario
        </button>
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center text-sm font-semibold text-slate-400">
          Cargando usuarios…
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Nombre</th>
                <th className="px-3 py-2">Correo</th>
                <th className="px-3 py-2">Rol</th>
                <th className="px-3 py-2">Alta</th>
                <th className="px-3 py-2 text-center">Estado</th>
                <th className="px-3 py-2 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usuarios.map((u) => (
                <tr key={u.id} className={u.activo ? '' : 'opacity-60'}>
                  <td className="px-3 py-2 font-semibold text-slate-800">{u.nombreCompleto}</td>
                  <td className="px-3 py-2">{u.email}</td>
                  <td className="px-3 py-2">
                    <select
                      className="input !w-36 !py-1"
                      value={u.rol}
                      onChange={(e) => cambiarRol.mutate({ usuario: u, nuevoRol: e.target.value as Rol })}
                      aria-label={`Rol de ${u.nombreCompleto}`}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">{fecha(u.createdAt)}</td>
                  <td className="px-3 py-2 text-center">
                    <span
                      className={`badge ${u.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}
                    >
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      className="text-xs font-bold text-red-600 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-40"
                      disabled={u.id === yo?.id}
                      onClick={() => alternar.mutate(u)}
                      title={u.id === yo?.id ? 'No puede desactivar su propio usuario' : ''}
                    >
                      {u.activo ? 'Desactivar' : 'Reactivar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal titulo="Nuevo usuario" abierto={modalAbierto} onCerrar={() => setModalAbierto(false)}>
        <form className="flex flex-col gap-4" onSubmit={guardar}>
          <div>
            <label htmlFor="u-nombre" className="label">
              Nombre completo *
            </label>
            <input
              id="u-nombre"
              className="input"
              value={nombreCompleto}
              onChange={(e) => setNombreCompleto(e.target.value)}
              placeholder="Ej. María López"
            />
          </div>
          <div>
            <label htmlFor="u-email" className="label">
              Correo electrónico *
            </label>
            <input
              id="u-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@cigrestaurant.local"
            />
          </div>
          <div>
            <label htmlFor="u-password" className="label">
              Contraseña * (mín. 8 caracteres)
            </label>
            <input
              id="u-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label htmlFor="u-rol" className="label">
              Rol *
            </label>
            <select id="u-rol" className="input" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-400">
              ADMIN: acceso total · GERENTE: catálogo, anular ventas, autorizar cierres · CAJERO: POS y caja ·
              COCINA: solo consulta de ventas.
            </p>
          </div>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setModalAbierto(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={crear.isPending}>
              {crear.isPending ? 'Creando…' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
