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
import { AlertTriangle, FolderOpen, LockKeyhole, Receipt, ShieldAlert, Unlock } from 'lucide-react';
import { cajaApi } from '../api/caja';
import type { CierreCajaHistorial, Moneda } from '../types';
import { fechaHora } from '../lib/fecha';
import { formatoMXN, formatoUSD, inputACentavos, stringDecimalACentavos } from '../lib/dinero';
import { mensajeDeError } from '../lib/errores';
import { notificarError, notificarExito } from '../stores/toast';

/** Campo de monto controlado con validación de formato. */
function CampoMonto({
  id,
  etiqueta,
  valor,
  onChange,
  placeholder = '0.00',
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
}): JSX.Element {
  const centavos = inputACentavos(valor);
  return (
    <div>
      <label htmlFor={id} className="label">
        {etiqueta}
      </label>
      <input
        id={id}
        className="input"
        inputMode="decimal"
        placeholder={placeholder}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
      />
      {valor.trim() !== '' && centavos === null && (
        <p className="mt-1 text-xs font-semibold text-red-600">
          Monto inválido: use hasta 2 decimales (ej. 150.50).
        </p>
      )}
    </div>
  );
}

/** Formulario de apertura de caja. */
function Apertura(): JSX.Element {
  const [aperturaMXN, setAperturaMXN] = useState('');
  const [aperturaUSD, setAperturaUSD] = useState('0.00');
  const [tipoCambio, setTipoCambio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      cajaApi.abrir({
        aperturaMXN: ((inputACentavos(aperturaMXN) ?? 0) / 100).toFixed(2),
        aperturaUSD: ((inputACentavos(aperturaUSD) ?? 0) / 100).toFixed(2),
        tipoCambioDia: ((inputACentavos(tipoCambio) ?? 0) / 100).toFixed(2),
      }),
    onSuccess: () => {
      notificarExito('Caja abierta correctamente.');
      setAperturaMXN('');
      setAperturaUSD('0.00');
      setTipoCambio('');
      void queryClient.invalidateQueries({ queryKey: ['sesion-activa'] });
      void queryClient.invalidateQueries({ queryKey: ['cierres'] });
    },
    onError: (err) => {
      setError(mensajeDeError(err));
      notificarError(mensajeDeError(err));
    },
  });

  const montoValido = (v: string): boolean => v.trim() !== '' && inputACentavos(v) !== null;

  const enviar = (e: React.FormEvent): void => {
    e.preventDefault();
    setError(null);
    if (!montoValido(aperturaMXN) || !montoValido(aperturaUSD) || !montoValido(tipoCambio)) {
      setError('Revise los montos: todos deben tener formato válido.');
      return;
    }
    if ((inputACentavos(tipoCambio) ?? 0) <= 0) {
      setError('El tipo de cambio debe ser mayor a cero.');
      return;
    }
    mutation.mutate();
  };

  return (
    <form className="card p-5" onSubmit={enviar}>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
        <Unlock className="h-5 w-5" aria-hidden="true" />
        Apertura de caja
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoMonto id="ap-mxn" etiqueta="Fondo inicial MXN" valor={aperturaMXN} onChange={setAperturaMXN} />
        <CampoMonto id="ap-usd" etiqueta="Fondo inicial USD" valor={aperturaUSD} onChange={setAperturaUSD} />
        <CampoMonto
          id="ap-tc"
          etiqueta="Tipo de cambio (MXN por 1 USD)"
          valor={tipoCambio}
          onChange={setTipoCambio}
          placeholder="18.50"
        />
      </div>
      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary mt-4" disabled={mutation.isPending}>
        {mutation.isPending ? 'Abriendo…' : 'Abrir caja'}
      </button>
    </form>
  );
}

/** Formulario de registro de gasto operativo. */
function RegistroGasto({ sesionId }: { sesionId: string }): JSX.Element {
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('MXN');
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      cajaApi.registrarGasto({
        descripcion: descripcion.trim(),
        monto: ((inputACentavos(monto) ?? 0) / 100).toFixed(2),
        moneda,
      }),
    onSuccess: () => {
      notificarExito('Gasto registrado.');
      setDescripcion('');
      setMonto('');
      void queryClient.invalidateQueries({ queryKey: ['sesion-activa'] });
    },
    onError: (err) => {
      setError(mensajeDeError(err));
      notificarError(mensajeDeError(err));
    },
  });

  const enviar = (e: React.FormEvent): void => {
    e.preventDefault();
    setError(null);
    if (descripcion.trim().length < 3) {
      setError('La descripción debe tener al menos 3 caracteres.');
      return;
    }
    const cents = inputACentavos(monto);
    if (cents === null || cents <= 0) {
      setError('El monto del gasto debe ser mayor a cero.');
      return;
    }
    mutation.mutate();
  };

  return (
    <form className="card p-5" onSubmit={enviar}>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
        <Receipt className="h-5 w-5" aria-hidden="true" />
        Registrar gasto operativo
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="gasto-desc" className="label">
            Descripción
          </label>
          <input
            id="gasto-desc"
            className="input"
            maxLength={200}
            placeholder="Ej. Compra de gas"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="gasto-monto" className="label">
            Monto
          </label>
          <input
            id="gasto-monto"
            className="input"
            inputMode="decimal"
            placeholder="0.00"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
          />
        </div>
      </div>
      <div className="mt-4 flex items-end gap-4">
        <div>
          <label htmlFor="gasto-moneda" className="label">
            Moneda
          </label>
          <select
            id="gasto-moneda"
            className="input"
            value={moneda}
            onChange={(e) => setMoneda(e.target.value as Moneda)}
          >
            <option value="MXN">MXN</option>
            <option value="USD">USD</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : 'Registrar gasto'}
        </button>
      </div>
      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-400">Gasto vinculado a la sesión {sesionId.slice(-6)}.</p>
    </form>
  );
}

/** Formulario de cierre con tabla comparativa Esperado vs Real. */
function CierreDeCaja({
  esperadoMXNCents,
  esperadoUSDCents,
}: {
  esperadoMXNCents: number;
  esperadoUSDCents: number;
}): JSX.Element {
  const [realMXN, setRealMXN] = useState('');
  const [realUSD, setRealUSD] = useState('0.00');
  const [notas, setNotas] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const realMXNCents = inputACentavos(realMXN) ?? null;
  const realUSDCents = inputACentavos(realUSD) ?? 0;

  const difMXN = realMXNCents !== null ? realMXNCents - esperadoMXNCents : null;
  const difUSD = realUSDCents - esperadoUSDCents;

  const toleranciaMXNCents = Math.round(Math.abs(esperadoMXNCents) * 0.01);
  const toleranciaUSDCents = Math.round(Math.abs(esperadoUSDCents) * 0.01);
  const excede =
    (difMXN !== null && Math.abs(difMXN) > toleranciaMXNCents) || Math.abs(difUSD) > toleranciaUSDCents;

  const mutation = useMutation({
    mutationFn: () =>
      cajaApi.cerrar({
        efectivoRealMXN: ((inputACentavos(realMXN) ?? 0) / 100).toFixed(2),
        efectivoRealUSD: ((inputACentavos(realUSD) ?? 0) / 100).toFixed(2),
        notasCierre: notas.trim() || undefined,
        contrasenaGerente: contrasena.trim() || undefined,
      }),
    onSuccess: (cierre) => {
      notificarExito(
        `Caja cerrada. Diferencia MXN ${(Number(cierre.diferenciaMXN) || 0).toFixed(2)} · USD ${(Number(cierre.diferenciaUSD) || 0).toFixed(2)}.`,
      );
      setRealMXN('');
      setRealUSD('0.00');
      setNotas('');
      setContrasena('');
      void queryClient.invalidateQueries({ queryKey: ['sesion-activa'] });
      void queryClient.invalidateQueries({ queryKey: ['cierres'] });
    },
    onError: (err) => {
      setError(mensajeDeError(err));
      notificarError(mensajeDeError(err));
    },
  });

  const enviar = (e: React.FormEvent): void => {
    e.preventDefault();
    setError(null);
    if (realMXNCents === null) {
      setError('Capture el efectivo real en MXN.');
      return;
    }
    if (excede && contrasena.trim() === '') {
      setError('La diferencia excede la tolerancia del 1%: capture la contraseña de un gerente/administrador.');
      return;
    }
    mutation.mutate();
  };

  return (
    <form className="card p-5" onSubmit={enviar}>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
        <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        Cierre de caja
      </h2>

      {/* Tabla comparativa */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">Moneda</th>
              <th className="px-3 py-2 text-right">Esperado</th>
              <th className="px-3 py-2 text-right">Real</th>
              <th className="px-3 py-2 text-right">Diferencia</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="px-3 py-2 font-bold">MXN</td>
              <td className="px-3 py-2 text-right font-semibold">{formatoMXN(esperadoMXNCents)}</td>
              <td className="px-3 py-2 text-right">
                <input
                  className="input !w-32 text-right"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={realMXN}
                  onChange={(e) => setRealMXN(e.target.value)}
                  aria-label="Efectivo real MXN"
                />
              </td>
              <td
                className={`px-3 py-2 text-right font-bold ${
                  difMXN === null
                    ? 'text-slate-400'
                    : Math.abs(difMXN) <= toleranciaMXNCents
                      ? 'text-emerald-600'
                      : 'text-red-600'
                }`}
              >
                {difMXN === null ? '—' : formatoMXN(difMXN)}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 font-bold">USD</td>
              <td className="px-3 py-2 text-right font-semibold">{formatoUSD(esperadoUSDCents)}</td>
              <td className="px-3 py-2 text-right">
                <input
                  className="input !w-32 text-right"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={realUSD}
                  onChange={(e) => setRealUSD(e.target.value)}
                  aria-label="Efectivo real USD"
                />
              </td>
              <td
                className={`px-3 py-2 text-right font-bold ${
                  Math.abs(difUSD) <= toleranciaUSDCents ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {formatoUSD(difUSD)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {excede && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          La diferencia supera la tolerancia del 1%. Se requiere autorización de gerencia para cerrar.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cierre-notas" className="label">
            Notas del cierre (opcional)
          </label>
          <textarea
            id="cierre-notas"
            className="input"
            rows={3}
            maxLength={1000}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Observaciones del turno…"
          />
        </div>
        <div>
          <label htmlFor="cierre-pass" className="label">
            Contraseña de gerente *
          </label>
          <input
            id="cierre-pass"
            type="password"
            className="input"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            placeholder={excede ? 'Requerida: diferencia > 1%' : 'Solo si la diferencia excede 1%'}
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-slate-400">
            Requerida cuando la diferencia excede el 1% del efectivo esperado.
          </p>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-danger mt-4" disabled={mutation.isPending}>
        {mutation.isPending ? 'Cerrando…' : 'Cerrar caja'}
      </button>
    </form>
  );
}

/** Historial de cierres. */
function Historial(): JSX.Element {
  const { data: cierres = [] } = useQuery({
    queryKey: ['cierres'],
    queryFn: () => cajaApi.historial(),
  });

  return (
    <section className="card p-5">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
        <FolderOpen className="h-5 w-5" aria-hidden="true" />
        Historial de cierres
      </h2>
      {cierres.length === 0 ? (
        <p className="text-sm font-semibold text-slate-400">Aún no hay cierres registrados.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Apertura</th>
                <th className="px-3 py-2">Cierre</th>
                <th className="px-3 py-2">Usuario</th>
                <th className="px-3 py-2 text-right">Esperado MXN</th>
                <th className="px-3 py-2 text-right">Real MXN</th>
                <th className="px-3 py-2 text-right">Dif. MXN</th>
                <th className="px-3 py-2 text-right">Dif. USD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cierres.map((cierre: CierreCajaHistorial) => {
                const difMXNCents = stringDecimalACentavos(cierre.diferenciaMXN);
                const difUSDCents = stringDecimalACentavos(cierre.diferenciaUSD);
                return (
                  <tr key={cierre.id}>
                    <td className="px-3 py-2">{fechaHora(cierre.fechaApertura)}</td>
                    <td className="px-3 py-2">
                      {cierre.fechaCierre ? fechaHora(cierre.fechaCierre) : '—'}
                    </td>
                    <td className="px-3 py-2">{cierre.usuario?.nombreCompleto ?? '—'}</td>
                    <td className="px-3 py-2 text-right">
                      {formatoMXN(stringDecimalACentavos(cierre.efectivoEsperadoMXN))}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatoMXN(stringDecimalACentavos(cierre.efectivoRealMXN))}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-bold ${
                        difMXNCents === 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {formatoMXN(difMXNCents)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-bold ${
                        difUSDCents === 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {formatoUSD(difUSDCents)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * Vista Caja: según el estado muestra el formulario de apertura o la sesión
 * activa con registro de gastos y cierre; el historial siempre visible.
 */
export function CajaPage(): JSX.Element {
  const { data: sesion, isLoading } = useQuery({
    queryKey: ['sesion-activa'],
    queryFn: () => cajaApi.sesionActiva(),
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center text-sm font-semibold text-slate-400">
        Cargando caja…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {!sesion ? (
        <Apertura />
      ) : (
        <>
          {/* Resumen de la sesión activa */}
          <section className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <ShieldAlert className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  Sesión de caja abierta
                </h2>
                <p className="text-xs text-slate-500">
                  Abierta por {sesion.usuarioNombre} · {fechaHora(sesion.fechaApertura)}
                </p>
              </div>
              <span className="badge bg-brand-100 text-brand-800">
                1 USD = {sesion.tipoCambioDia} MXN
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Apertura MXN</p>
                <p className="font-black text-slate-900">
                  {formatoMXN(stringDecimalACentavos(sesion.aperturaMXN))}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Apertura USD</p>
                <p className="font-black text-slate-900">
                  {formatoUSD(stringDecimalACentavos(sesion.aperturaUSD))}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Ventas efectivo MXN</p>
                <p className="font-black text-slate-900">
                  {formatoMXN(stringDecimalACentavos(sesion.resumen.ventasEfectivoMXN))}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Ventas efectivo USD</p>
                <p className="font-black text-slate-900">
                  {formatoUSD(stringDecimalACentavos(sesion.resumen.ventasEfectivoUSD))}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-[11px] font-bold uppercase text-slate-500">Gastos MXN / USD</p>
                <p className="font-black text-slate-900">
                  {formatoMXN(stringDecimalACentavos(sesion.resumen.gastosMXN))} /{' '}
                  {formatoUSD(stringDecimalACentavos(sesion.resumen.gastosUSD))}
                </p>
              </div>
              <div className="rounded-lg bg-brand-50 p-3 ring-1 ring-brand-200">
                <p className="text-[11px] font-bold uppercase text-brand-700">Esperado MXN</p>
                <p className="font-black text-brand-800">
                  {formatoMXN(stringDecimalACentavos(sesion.resumen.esperadoMXN))}
                </p>
                <p className="text-[11px] font-bold uppercase text-brand-700">Esperado USD</p>
                <p className="font-black text-brand-800">
                  {formatoUSD(stringDecimalACentavos(sesion.resumen.esperadoUSD))}
                </p>
              </div>
            </div>

            {sesion.gastos.length > 0 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-bold text-slate-600">
                  Gastos del turno ({sesion.gastos.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {sesion.gastos.map((g) => (
                    <li key={g.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span>
                        {g.descripcion}{' '}
                        <span className="text-xs text-slate-400">
                          · {g.usuarioNombre} · {fechaHora(g.fechaHora)}
                        </span>
                      </span>
                      <span className="font-bold">
                        {g.moneda === 'MXN'
                          ? formatoMXN(stringDecimalACentavos(g.monto))
                          : formatoUSD(stringDecimalACentavos(g.monto))}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <RegistroGasto sesionId={sesion.id} />

          <CierreDeCaja
            esperadoMXNCents={stringDecimalACentavos(sesion.resumen.esperadoMXN)}
            esperadoUSDCents={stringDecimalACentavos(sesion.resumen.esperadoUSD)}
          />
        </>
      )}

      <Historial />
    </div>
  );
}
