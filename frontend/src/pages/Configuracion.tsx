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

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { configApi } from '../api/config';
import { setZonaHoraria } from '../lib/fecha';
import { mensajeDeError } from '../lib/errores';
import { notificarError, notificarExito } from '../stores/toast';

/** Zonas horarias sugeridas (editables como texto libre). */
const ZONAS_SUGERIDAS = [
  'America/Tijuana',
  'America/Hermosillo',
  'America/Mazatlan',
  'America/Mexico_City',
  'America/Cancun',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'UTC',
];

/**
 * Vista Configuración (solo ADMIN): zona horaria operativa del sistema.
 * La base de datos guarda fechas en su zona por defecto (UTC); esta zona
 * horaria SOLO afecta cómo el frontend presenta las fechas al usuario.
 */
export function ConfiguracionPage(): JSX.Element {
  const queryClient = useQueryClient();
  const [zona, setZona] = useState('');
  const [zonaPersonalizada, setZonaPersonalizada] = useState('');

  const { data: configuraciones = [], isLoading } = useQuery({
    queryKey: ['configuracion'],
    queryFn: () => configApi.listar(),
  });

  const actual = configuraciones.find((c) => c.clave === 'TIMEZONE')?.valor ?? 'America/Tijuana';

  useEffect(() => {
    if (!zona) {
      setZona(ZONAS_SUGERIDAS.includes(actual) ? actual : '__otra');
      setZonaPersonalizada(ZONAS_SUGERIDAS.includes(actual) ? '' : actual);
    }
  }, [actual, zona]);

  const guardar = useMutation({
    mutationFn: (valor: string) => configApi.actualizar('TIMEZONE', valor),
    onSuccess: (item) => {
      notificarExito(`Zona horaria actualizada a ${item.valor}.`);
      setZonaHoraria(item.valor);
      setZonaPersonalizada('');
      setZona('');
      void queryClient.invalidateQueries({ queryKey: ['configuracion'] });
      void queryClient.invalidateQueries({ queryKey: ['config-publica'] });
    },
    onError: (err) => notificarError(mensajeDeError(err)),
  });

  const valorElegido = zona === '__otra' ? zonaPersonalizada.trim() : zona;

  const enviar = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!valorElegido) {
      notificarError('Seleccione o escriba una zona horaria válida.');
      return;
    }
    guardar.mutate(valorElegido);
  };

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <h1 className="text-lg font-bold text-slate-800">⚙️ Configuración del sistema</h1>

      <form className="card flex flex-col gap-4 p-5" onSubmit={enviar}>
        <div>
          <h2 className="font-bold text-slate-700">Zona horaria (clave TIMEZONE)</h2>
          <p className="mt-1 text-sm text-slate-500">
            Zona horaria usada para <strong>mostrar</strong> fechas y horas en toda la aplicación (ventas,
            caja, gastos). El almacenamiento en la base de datos permanece en su zona por defecto (UTC) y no
            se altera.
          </p>
        </div>

        <div>
          <label htmlFor="zona" className="label">
            Zona horaria preferida
          </label>
          <select id="zona" className="input" value={zona} onChange={(e) => setZona(e.target.value)}>
            {ZONAS_SUGERIDAS.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
            <option value="__otra">Otra (escribir)…</option>
          </select>
        </div>

        {zona === '__otra' && (
          <div>
            <label htmlFor="zona-custom" className="label">
              Identificador IANA (ej. America/Tijuana)
            </label>
            <input
              id="zona-custom"
              className="input"
              placeholder="America/Monterrey"
              value={zonaPersonalizada}
              onChange={(e) => setZonaPersonalizada(e.target.value)}
            />
          </div>
        )}

        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <p>
            <span className="font-bold">Valor actual: </span>
            {isLoading ? 'Cargando…' : actual}
          </p>
        </div>

        <button type="submit" className="btn btn-primary self-start" disabled={guardar.isPending || isLoading}>
          {guardar.isPending ? 'Guardando…' : 'Guardar zona horaria'}
        </button>
      </form>

      {/* Otras configuraciones (solo lectura informativa) */}
      {configuraciones.filter((c) => c.clave !== 'TIMEZONE').length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 font-bold text-slate-700">Otras configuraciones</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {configuraciones
              .filter((c) => c.clave !== 'TIMEZONE')
              .map((c) => (
                <li key={c.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span className="font-semibold">{c.clave}</span>
                  <span>{c.valor}</span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}
