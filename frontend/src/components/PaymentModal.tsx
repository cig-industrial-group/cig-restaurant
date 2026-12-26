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

import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal } from './Modal';
import { ventasApi } from '../api/ventas';
import type { MetodoPago, Moneda, SesionCaja, Venta } from '../types';
import { centavosAString, centavosMXNaUSD, formatoMoneda, inputACentavos } from '../lib/dinero';
import { totalCarritoCents, useCarritoStore } from '../stores/carrito';
import { notificarError, notificarExito } from '../stores/toast';
import { mensajeDeError } from '../lib/errores';

interface FilaPago {
  metodo: MetodoPago;
  monto: string;
  codigoAutorizacion: string;
  folioOperacion: string;
}

interface PaymentModalProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Sesión de caja activa (necesaria para el tipo de cambio en USD). */
  sesion: SesionCaja | null;
}

/**
 * Modal de cobro del POS:
 *  - Elige moneda MXN o USD (USD convierte con el tipo de cambio de la caja activa).
 *  - Hasta 3 filas de pago (método + monto + campos condicionales).
 *  - "Confirmar" se bloquea hasta que Σ pagos === total exactamente.
 */
export function PaymentModal({ abierto, onCerrar, sesion }: PaymentModalProps): JSX.Element {
  const items = useCarritoStore((s) => s.items);
  const vaciar = useCarritoStore((s) => s.vaciar);
  const queryClient = useQueryClient();

  const [moneda, setMoneda] = useState<Moneda>('MXN');
  const [filas, setFilas] = useState<FilaPago[]>([
    { metodo: 'EFECTIVO', monto: '', codigoAutorizacion: '', folioOperacion: '' },
  ]);
  const [ventaFinalizada, setVentaFinalizada] = useState<Venta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalMXNCents = totalCarritoCents(items);
  const tipoCambio = sesion ? Number(sesion.tipoCambioDia) : 0;
  const totalCents = moneda === 'MXN' ? totalMXNCents : centavosMXNaUSD(totalMXNCents, tipoCambio);

  const crearFila = (): FilaPago => ({ metodo: 'EFECTIVO', monto: '', codigoAutorizacion: '', folioOperacion: '' });

  const actualizarFila = (indice: number, cambios: Partial<FilaPago>): void => {
    setError(null);
    setFilas((prev) => prev.map((f, i) => (i === indice ? { ...f, ...cambios } : f)));
  };

  /** Valida cada fila y calcula la suma de pagos en centavos. */
  const { filasValidas, sumaPagosCents } = useMemo(() => {
    let validas = true;
    let suma = 0;
    for (const fila of filas) {
      const monto = inputACentavos(fila.monto);
      if (monto === null || monto <= 0) {
        validas = false;
        break;
      }
      if (fila.metodo === 'TARJETA' && !fila.codigoAutorizacion.trim()) {
        validas = false;
        break;
      }
      if (fila.metodo === 'TRANSFERENCIA' && !fila.folioOperacion.trim()) {
        validas = false;
        break;
      }
      suma += monto;
    }
    return { filasValidas: validas, sumaPagosCents: suma };
  }, [filas]);

  const pagosCuadran = filasValidas && sumaPagosCents === totalCents && totalCents > 0;

  const mutation = useMutation({
    mutationFn: () =>
      ventasApi.crear({
        moneda,
        items: items.map((item) => ({
          productoId: item.productoId,
          varianteId: item.varianteId ?? undefined,
          cantidad: item.cantidad,
          notas: item.notas ?? undefined,
          modificadorIds: item.modificadores.map((m) => m.id),
        })),
        pagos: filas.map((fila) => ({
          metodo: fila.metodo,
          monto: centavosAString(inputACentavos(fila.monto) ?? 0),
          codigoAutorizacion: fila.metodo === 'TARJETA' ? fila.codigoAutorizacion.trim() : undefined,
          folioOperacion: fila.metodo === 'TRANSFERENCIA' ? fila.folioOperacion.trim() : undefined,
        })),
      }),
    onSuccess: (venta) => {
      vaciar();
      setVentaFinalizada(venta);
      void queryClient.invalidateQueries({ queryKey: ['sesion-activa'] });
      void queryClient.invalidateQueries({ queryKey: ['ventas'] });
    },
    onError: (err) => {
      setError(mensajeDeError(err));
      notificarError(mensajeDeError(err));
    },
  });

  const reiniciar = (): void => {
    setMoneda('MXN');
    setFilas([crearFila()]);
    setVentaFinalizada(null);
    setError(null);
  };

  const cerrar = (): void => {
    reiniciar();
    onCerrar();
  };

  const confirmar = (): void => {
    if (!pagosCuadran || mutation.isPending) return;
    setError(null);
    mutation.mutate();
  };

  // ---------------------------------------------------------------- pantalla de éxito
  if (ventaFinalizada) {
    return (
      <Modal titulo="Venta registrada" abierto={abierto} onCerrar={cerrar}>
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl" aria-hidden="true">
            ✅
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Venta #{ventaFinalizada.numeroVenta}
            </p>
            <p className="text-3xl font-black text-slate-900">
              {formatoMoneda(
                inputACentavos(ventaFinalizada.montoTotal) ?? 0,
                ventaFinalizada.moneda,
              )}
            </p>
            {ventaFinalizada.tipoCambio && (
              <p className="mt-1 text-xs text-slate-500">
                Tipo de cambio aplicado: {ventaFinalizada.tipoCambio} MXN/USD
              </p>
            )}
          </div>
          <button type="button" className="btn btn-primary w-full" onClick={cerrar}>
            Nueva venta
          </button>
        </div>
      </Modal>
    );
  }

  // ---------------------------------------------------------------- pantalla de cobro
  return (
    <Modal titulo="Cobrar venta" abierto={abierto} onCerrar={cerrar} ancho="max-w-2xl">
      <div className="flex flex-col gap-5">
        {/* Moneda */}
        <div>
          <p className="label">Moneda de la venta</p>
          <div className="grid grid-cols-2 gap-2">
            {(['MXN', 'USD'] as Moneda[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMoneda(m)}
                disabled={m === 'USD' && (!sesion || !(tipoCambio > 0))}
                className={`rounded-lg border px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  moneda === m
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400'
                }`}
              >
                {m === 'MXN' ? '🇲🇽 MXN' : '🇺🇸 USD'}
              </button>
            ))}
          </div>
          {moneda === 'MXN' && sesion && (
            <p className="mt-1 text-xs text-slate-500">
              Tipo de cambio de la sesión: 1 USD = {sesion.tipoCambioDia} MXN
            </p>
          )}
          {!sesion && (
            <p className="mt-1 text-xs text-red-600">
              No hay una sesión de caja abierta: abra la caja antes de vender (se requiere para registrar la venta).
            </p>
          )}
        </div>

        {/* Total */}
        <div className="rounded-xl bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold uppercase tracking-wide text-slate-300">
              Total a cobrar ({moneda})
            </span>
            <span className="text-3xl font-black">{formatoMoneda(totalCents, moneda)}</span>
          </div>
          {moneda === 'USD' && totalMXNCents > 0 && (
            <p className="mt-1 text-right text-xs text-slate-400">
              {formatoMoneda(totalMXNCents, 'MXN')} ÷ {tipoCambio.toFixed(4)} MXN/USD
            </p>
          )}
        </div>

        {/* Filas de pago */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="label mb-0">Pagos (hasta 3)</p>
            {filas.length < 3 && (
              <button
                type="button"
                className="text-sm font-bold text-brand-600 hover:text-brand-800"
                onClick={() => setFilas((prev) => [...prev, crearFila()])}
              >
                + Agregar pago
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {filas.map((fila, indice) => (
              <div key={indice} className="card p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor={`metodo-${indice}`}>
                      Método
                    </label>
                    <select
                      id={`metodo-${indice}`}
                      className="input"
                      value={fila.metodo}
                      onChange={(e) => actualizarFila(indice, { metodo: e.target.value as MetodoPago })}
                    >
                      <option value="EFECTIVO">Efectivo</option>
                      <option value="TARJETA">Tarjeta</option>
                      <option value="TRANSFERENCIA">Transferencia</option>
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor={`monto-${indice}`}>
                      Monto ({moneda})
                    </label>
                    <input
                      id={`monto-${indice}`}
                      className="input"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={fila.monto}
                      onChange={(e) => actualizarFila(indice, { monto: e.target.value })}
                    />
                  </div>
                </div>

                {fila.metodo === 'TARJETA' && (
                  <div className="mt-3">
                    <label className="label" htmlFor={`codigo-${indice}`}>
                      Código de autorización *
                    </label>
                    <input
                      id={`codigo-${indice}`}
                      className="input"
                      maxLength={60}
                      value={fila.codigoAutorizacion}
                      onChange={(e) => actualizarFila(indice, { codigoAutorizacion: e.target.value })}
                      placeholder="Ej. A88231"
                    />
                  </div>
                )}

                {fila.metodo === 'TRANSFERENCIA' && (
                  <div className="mt-3">
                    <label className="label" htmlFor={`folio-${indice}`}>
                      Folio de operación *
                    </label>
                    <input
                      id={`folio-${indice}`}
                      className="input"
                      maxLength={60}
                      value={fila.folioOperacion}
                      onChange={(e) => actualizarFila(indice, { folioOperacion: e.target.value })}
                      placeholder="Ej. TRF-2026-000123"
                    />
                  </div>
                )}

                {filas.length > 1 && (
                  <button
                    type="button"
                    className="mt-2 text-xs font-bold text-red-600 hover:text-red-800"
                    onClick={() => setFilas((prev) => prev.filter((_, i) => i !== indice))}
                  >
                    Quitar este pago
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Estado de la suma */}
        <div
          className={`rounded-lg px-4 py-3 text-sm font-semibold ${
            pagosCuadran
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-amber-50 text-amber-800'
          }`}
          role="status"
        >
          {formatoMoneda(sumaPagosCents, moneda)} de {formatoMoneda(totalCents, moneda)}
          {pagosCuadran
            ? ' — pagos cuadran con el total ✅'
            : ' — la suma de los pagos debe ser EXACTAMENTE igual al total.'}
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={cerrar}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary px-8"
            onClick={confirmar}
            disabled={!pagosCuadran || mutation.isPending || !sesion}
          >
            {mutation.isPending ? 'Procesando…' : 'Confirmar cobro'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
