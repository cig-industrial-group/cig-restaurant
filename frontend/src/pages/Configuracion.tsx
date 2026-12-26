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

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, Coins, Image as ImageIcon, Percent, ReceiptText, Settings, Store } from 'lucide-react';
import { configApi } from '../api/config';
import type { ConfiguracionItem, Moneda } from '../types';
import { setZonaHoraria } from '../lib/fecha';
import { mensajeDeError } from '../lib/errores';
import { notificarError, notificarExito } from '../stores/toast';

/** Zonas horarias sugeridas (editables como texto libre). */
const ZONAS_SUGERIDAS = [
  'UTC',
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
];

interface FilaAjuste {
  Icono: typeof Store;
  etiqueta: string;
  ayuda: string;
  tipo: 'texto' | 'moneda' | 'numero';
}

/**
 * Metadatos de presentación de los ajustes globales (Punto 5). Las claves y
 * validaciones reales viven en el backend; aquí solo se declara cómo se editan.
 */
const AJUSTES_UI: Record<string, FilaAjuste> = {
  BUSINESS_NAME: { Icono: Store, etiqueta: 'Nombre del negocio', ayuda: 'Se muestra en la interfaz y en los tickets.', tipo: 'texto' },
  BUSINESS_LOGO_URL: { Icono: ImageIcon, etiqueta: 'Logo del negocio', ayuda: 'Ruta relativa (ej. /logo.png) o URL https.', tipo: 'texto' },
  TAX_RATE: { Icono: Percent, etiqueta: 'Tasa de impuestos (%)', ayuda: 'Porcentaje aplicable según la normativa de la instalación.', tipo: 'numero' },
  DEFAULT_CURRENCY: { Icono: Coins, etiqueta: 'Divisa predeterminada', ayuda: 'Divisa con la que el POS abre por defecto.', tipo: 'moneda' },
  RECEIPT_FOOTER: { Icono: ReceiptText, etiqueta: 'Pie del ticket', ayuda: 'Mensaje impreso al final de los tickets.', tipo: 'texto' },
  LOW_STOCK_THRESHOLD: { Icono: ReceiptText, etiqueta: 'Umbral de stock bajo', ayuda: 'Cantidad global para alertas de stock.', tipo: 'numero' },
};

const ORDEN_AJUSTES = [
  'BUSINESS_NAME',
  'BUSINESS_LOGO_URL',
  'TAX_RATE',
  'DEFAULT_CURRENCY',
  'RECEIPT_FOOTER',
  'LOW_STOCK_THRESHOLD',
];

/**
 * Vista Configuración General (solo ADMIN):
 *  - Zona horaria operativa (TIMEZONE).
 *  - Punto 5: formulario de ajustes globales clave-valor del negocio
 *    (BUSINESS_NAME, BUSINESS_LOGO_URL, TAX_RATE, DEFAULT_CURRENCY,
 *    RECEIPT_FOOTER, LOW_STOCK_THRESHOLD).
 */
export function ConfiguracionPage(): JSX.Element {
  const queryClient = useQueryClient();

  const [zona, setZona] = useState('');
  const [zonaPersonalizada, setZonaPersonalizada] = useState('');
  const [valores, setValores] = useState<Record<string, string>>({});
  const [guardandoClave, setGuardandoClave] = useState<string | null>(null);

  const { data: configuraciones = [], isLoading } = useQuery({
    queryKey: ['configuracion'],
    queryFn: () => configApi.listar(),
  });

  const { data: ajustes = [] } = useQuery({
    queryKey: ['configuracion-ajustes'],
    queryFn: () => configApi.ajustes(),
  });

  const actual = configuraciones.find((c) => c.clave === 'TIMEZONE')?.valor ?? 'UTC';

  useEffect(() => {
    if (!zona) {
      setZona(ZONAS_SUGERIDAS.includes(actual) ? actual : '__otra');
      setZonaPersonalizada(ZONAS_SUGERIDAS.includes(actual) ? '' : actual);
    }
  }, [actual, zona]);

  // Punto 5: siembra los valores actuales de los ajustes en el formulario.
  useEffect(() => {
    const iniciales: Record<string, string> = {};
    for (const ajuste of ajustes) {
      iniciales[ajuste.clave] = ajuste.valor;
    }
    setValores((prev) => (Object.keys(prev).length === 0 ? iniciales : { ...iniciales, ...prev }));
  }, [ajustes]);

  const guardar = useMutation({
    mutationFn: ({ clave, valor }: { clave: string; valor: string }) =>
      configApi.actualizar(clave, valor),
    onSuccess: (item, variables) => {
      const meta = AJUSTES_UI[variables.clave];
      notificarExito(`${meta ? meta.etiqueta : variables.clave} actualizado correctamente.`);
      if (variables.clave === 'TIMEZONE') {
        setZonaHoraria(item.valor);
        setZonaPersonalizada('');
        setZona('');
      }
      setGuardandoClave(null);
      void queryClient.invalidateQueries({ queryKey: ['configuracion'] });
      void queryClient.invalidateQueries({ queryKey: ['configuracion-ajustes'] });
      void queryClient.invalidateQueries({ queryKey: ['config-publica'] });
    },
    onError: (err) => {
      setGuardandoClave(null);
      notificarError(mensajeDeError(err));
    },
  });

  const valorElegido = zona === '__otra' ? zonaPersonalizada.trim() : zona;

  const enviarZona = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!valorElegido) {
      notificarError('Seleccione o escriba una zona horaria válida.');
      return;
    }
    setGuardandoClave('TIMEZONE');
    guardar.mutate({ clave: 'TIMEZONE', valor: valorElegido });
  };

  const enviarAjuste = (clave: string): void => {
    const valor = (valores[clave] ?? '').trim();
    if (!valor) {
      notificarError('El valor no puede estar vacío.');
      return;
    }
    setGuardandoClave(clave);
    guardar.mutate({ clave, valor });
  };

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
        <Settings className="h-5 w-5" aria-hidden="true" />
        Configuración General
      </h1>

      {/* Ajustes globales del negocio (Punto 5) */}
      <section className="card p-6">
        <h2 className="font-bold text-slate-900">Ajustes del negocio</h2>
        <p className="mt-1 text-sm text-slate-600">
          Valores globales clave-valor usados por el sistema: identidad del negocio, impuestos,
          divisa predeterminada, ticket y alertas de inventario. Cada campo se guarda de forma
          independiente.
        </p>

        <div className="mt-4 flex flex-col gap-4">
          {ORDEN_AJUSTES.map((clave) => {
            const meta = AJUSTES_UI[clave];
            if (!meta) return null;
            const valor = valores[clave] ?? '';
            const guardando = guardandoClave === clave;
            return (
              <div key={clave} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <label htmlFor={`ajuste-${clave}`} className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <meta.Icono className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  {meta.etiqueta}
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ring-1 ring-slate-200">
                    {clave}
                  </span>
                </label>
                <p className="mt-0.5 text-xs text-slate-500">{meta.ayuda}</p>

                {meta.tipo === 'moneda' ? (
                  <select
                    id={`ajuste-${clave}`}
                    className="input mt-2"
                    value={valor}
                    onChange={(e) => setValores((prev) => ({ ...prev, [clave]: e.target.value as Moneda }))}
                  >
                    <option value="MXN">MXN</option>
                    <option value="USD">USD</option>
                  </select>
                ) : (
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    {clave === 'RECEIPT_FOOTER' ? (
                      <textarea
                        id={`ajuste-${clave}`}
                        className="input"
                        rows={2}
                        maxLength={300}
                        value={valor}
                        onChange={(e) => setValores((prev) => ({ ...prev, [clave]: e.target.value }))}
                      />
                    ) : (
                      <input
                        id={`ajuste-${clave}`}
                        className="input"
                        inputMode={meta.tipo === 'numero' ? 'decimal' : 'text'}
                        value={valor}
                        onChange={(e) => setValores((prev) => ({ ...prev, [clave]: e.target.value }))}
                      />
                    )}
                    <button
                      type="button"
                      className="btn btn-primary shrink-0"
                      disabled={guardando || guardar.isPending}
                      onClick={() => enviarAjuste(clave)}
                    >
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      {guardando ? 'Guardando...' : 'Guardar'}
                    </button>
                  </div>
                )}
                {meta.tipo === 'moneda' && (
                  <button
                    type="button"
                    className="btn btn-primary mt-2"
                    disabled={guardando || guardar.isPending}
                    onClick={() => enviarAjuste(clave)}
                  >
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    {guardando ? 'Guardando...' : 'Guardar'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Zona horaria */}
      <form className="card flex flex-col gap-4 p-6" onSubmit={enviarZona}>
        <div>
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <Clock className="h-5 w-5 text-brand-600" aria-hidden="true" />
            Zona horaria (TIMEZONE)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Zona horaria usada para <strong>mostrar</strong> fechas y horas en toda la aplicación
            (ventas, caja, gastos). El almacenamiento en la base de datos permanece en su zona por
            defecto (UTC) y no se altera.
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
            <option value="__otra">Otra (escribir)...</option>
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
            {isLoading ? 'Cargando...' : actual}
          </p>
        </div>

        <button
          type="submit"
          className="btn btn-primary self-start"
          disabled={guardandoClave === 'TIMEZONE' || guardar.isPending || isLoading}
        >
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {guardandoClave === 'TIMEZONE' ? 'Guardando...' : 'Guardar zona horaria'}
        </button>
      </form>

      {/* Otras configuraciones (solo lectura informativa) */}
      {configuraciones.filter((c) => c.clave !== 'TIMEZONE' && !(c.clave in AJUSTES_UI)).length > 0 && (
        <section className="card p-6">
          <h2 className="mb-3 font-bold text-slate-900">Otras configuraciones</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {configuraciones
              .filter((c) => c.clave !== 'TIMEZONE' && !(c.clave in AJUSTES_UI))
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
