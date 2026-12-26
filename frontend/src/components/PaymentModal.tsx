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

import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Banknote, CheckCircle2, Coins, CreditCard, Landmark, Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';
import { ventasApi } from '../api/ventas';
import type { MetodoPago, Moneda, SesionCaja, Venta } from '../types';
import {
  centavosAString,
  centavosMXNaUSD,
  convertirCentavosEntreDivisas,
  formatoMoneda,
  inputACentavos,
} from '../lib/dinero';
import { totalCarritoCents, useCarritoStore } from '../stores/carrito';
import { notificarError } from '../stores/toast';
import { mensajeDeError } from '../lib/errores';

interface FilaPago {
  metodo: MetodoPago;
  /** Punto 1: divisa independiente por cada fila de pago. */
  moneda: Moneda;
  monto: string;
  /** Punto 2: monto que el cliente entregó en la divisa de la fila. */
  montoRecibido: string;
  codigoAutorizacion: string;
  folioOperacion: string;
}

interface PaymentModalProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Sesión de caja activa (necesaria para el tipo de cambio). */
  sesion: SesionCaja | null;
}

const ICONO_METODO: Record<MetodoPago, typeof Banknote> = {
  EFECTIVO: Banknote,
  TARJETA: CreditCard,
  TRANSFERENCIA: Landmark,
};

/**
 * Modal de cobro del POS:
 *  - Elige la divisa base de la venta (MXN o USD; USD convierte con el tipo
 *    de cambio de la caja activa).
 *  - Punto 1: cada fila de pago tiene su PROPIO selector de divisa (MXN/USD);
 *    el backend convierte cada pago a la divisa base con el tipo de cambio
 *    del cierre activo.
 *  - Punto 2: campo "Monto recibido" por fila (efectivo); si lo recibido es
 *    mayor al pendiente se calcula y muestra el "Cambio a devolver" en tiempo
 *    real y se habilita el botón de confirmar.
 *  - "Confirmar" se habilita cuando la suma de los pagos convertidos a la
 *    divisa base es EXACTAMENTE el total y ningún recibido es menor al cobro.
 */
export function PaymentModal({ abierto, onCerrar, sesion }: PaymentModalProps): JSX.Element {
  const items = useCarritoStore((s) => s.items);
  const vaciar = useCarritoStore((s) => s.vaciar);
  const queryClient = useQueryClient();

  const [moneda, setMoneda] = useState<Moneda>('MXN');
  const [filas, setFilas] = useState<FilaPago[]>([
    { metodo: 'EFECTIVO', moneda: 'MXN', monto: '', montoRecibido: '', codigoAutorizacion: '', folioOperacion: '' },
  ]);
  const [ventaFinalizada, setVentaFinalizada] = useState<Venta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalMXNCents = totalCarritoCents(items);
  const tipoCambio = sesion ? Number(sesion.tipoCambioDia) : 0;
  const totalCents = moneda === 'MXN' ? totalMXNCents : centavosMXNaUSD(totalMXNCents, tipoCambio);

  const crearFila = (): FilaPago => ({
    metodo: 'EFECTIVO',
    moneda,
    monto: '',
    montoRecibido: '',
    codigoAutorizacion: '',
    folioOperacion: '',
  });

  const actualizarFila = (indice: number, cambios: Partial<FilaPago>): void => {
    setError(null);
    setFilas((prev) => prev.map((f, i) => (i === indice ? { ...f, ...cambios } : f)));
  };

  /**
   * Valida cada fila, calcula la suma de los pagos convertidos a la divisa
   * base (Punto 1) y el cambio total a devolver (Punto 2). Todo en centavos.
   */
  const { filasValidas, sumaPagosBaseCents, cambioTotalCents, cambioPorFila } = useMemo(() => {
    let validas = true;
    let sumaBase = 0;
    let cambioTotal = 0;
    const cambios: number[] = [];

    for (const fila of filas) {
      const montoCents = inputACentavos(fila.monto);
      if (montoCents === null || montoCents <= 0) {
        validas = false;
        cambios.push(0);
        continue;
      }
      if (fila.metodo === 'TARJETA' && !fila.codigoAutorizacion.trim()) {
        validas = false;
      }
      if (fila.metodo === 'TRANSFERENCIA' && !fila.folioOperacion.trim()) {
        validas = false;
      }

      // Punto 2: lo recibido por fila (cobro exacto si viene vacío o en métodos electrónicos).
      const recibidoCents =
        fila.metodo === 'EFECTIVO' && fila.montoRecibido.trim() !== ''
          ? inputACentavos(fila.montoRecibido)
          : montoCents;

      if (fila.metodo === 'EFECTIVO' && fila.montoRecibido.trim() !== '' && (recibidoCents === null || recibidoCents < montoCents)) {
        validas = false;
      }
      const recibidoFinal = recibidoCents ?? montoCents;
      const cambioFila = Math.max(recibidoFinal - montoCents, 0);
      cambios.push(cambioFila);
      cambioTotal += cambioFila;

      // Punto 1: convierte el cobro de esta fila a la divisa base de la venta.
      sumaBase += convertirCentavosEntreDivisas(montoCents, fila.moneda, moneda, tipoCambio);
    }

    return {
      filasValidas: validas,
      sumaPagosBaseCents: sumaBase,
      cambioTotalCents: cambioTotal,
      cambioPorFila: cambios,
    };
  }, [filas, moneda, tipoCambio]);

  const pagosCuadran = filasValidas && sumaPagosBaseCents === totalCents && totalCents > 0;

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
          moneda: fila.moneda,
          monto: centavosAString(inputACentavos(fila.monto) ?? 0),
          // Punto 2: solo se envía en efectivo; el backend lo normaliza.
          montoRecibido:
            fila.metodo === 'EFECTIVO' && fila.montoRecibido.trim() !== ''
              ? centavosAString(inputACentavos(fila.montoRecibido) ?? 0)
              : undefined,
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
    const cambioVentaTotal = (ventaFinalizada.pagos ?? []).reduce(
      (acc, p) => acc + Math.round(Number(p.cambio || 0) * 100),
      0,
    );
    return (
      <Modal titulo="Venta registrada" abierto={abierto} onCerrar={cerrar}>
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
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
            {cambioVentaTotal > 0 && (
              <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700">
                Cambio devuelto al cliente:{' '}
                {formatoMoneda(cambioVentaTotal, ventaFinalizada.moneda)}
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
        {/* Divisa base de la venta */}
        <div>
          <p className="label">Divisa de la venta</p>
          <div className="grid grid-cols-2 gap-2">
            {(['MXN', 'USD'] as Moneda[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMoneda(m)}
                disabled={m === 'USD' && (!sesion || !(tipoCambio > 0))}
                className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  moneda === m
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-brand-400'
                }`}
              >
                <Coins className="h-5 w-5" aria-hidden="true" />
                {m}
              </button>
            ))}
          </div>
          {sesion && tipoCambio > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              Tipo de cambio de la sesión: 1 USD = {sesion.tipoCambioDia} MXN
            </p>
          )}
          {!sesion && (
            <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              No hay una sesión de caja abierta: abra la caja antes de vender (se requiere para registrar la venta).
            </p>
          )}
        </div>

        {/* Total */}
        <div className="rounded-lg bg-slate-900 px-5 py-4 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold uppercase tracking-wide text-slate-300">
              Total a cobrar ({moneda})
            </span>
            <span className="text-3xl font-black">{formatoMoneda(totalCents, moneda)}</span>
          </div>
          {moneda === 'USD' && totalMXNCents > 0 && (
            <p className="mt-1 text-right text-xs text-slate-400">
              {formatoMoneda(totalMXNCents, 'MXN')} / {tipoCambio.toFixed(4)} MXN por USD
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
                className="flex items-center gap-1 text-sm font-bold text-brand-600 hover:text-brand-800"
                onClick={() => setFilas((prev) => [...prev, crearFila()])}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Agregar pago
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3">
            {filas.map((fila, indice) => {
              const IconoMetodo = ICONO_METODO[fila.metodo];
              const montoCents = inputACentavos(fila.monto) ?? 0;
              const cambioFila = cambioPorFila[indice] ?? 0;
              return (
                <div key={indice} className="card p-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                    {/* Punto 1: selector de divisa independiente por fila. */}
                    <div>
                      <label className="label" htmlFor={`moneda-pago-${indice}`}>
                        Divisa del pago
                      </label>
                      <select
                        id={`moneda-pago-${indice}`}
                        className="input"
                        value={fila.moneda}
                        onChange={(e) => actualizarFila(indice, { moneda: e.target.value as Moneda })}
                      >
                        <option value="MXN">MXN</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                    <div>
                      <label className="label" htmlFor={`monto-${indice}`}>
                        Monto ({fila.moneda})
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

                  {/* Punto 2: monto recibido en efectivo con cálculo de cambio en vivo. */}
                  {fila.metodo === 'EFECTIVO' && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor={`recibido-${indice}`}>
                          Monto recibido ({fila.moneda})
                        </label>
                        <input
                          id={`recibido-${indice}`}
                          className="input"
                          inputMode="decimal"
                          placeholder={centavosAString(montoCents)}
                          value={fila.montoRecibido}
                          onChange={(e) => actualizarFila(indice, { montoRecibido: e.target.value })}
                        />
                      </div>
                      <div
                        className={`flex items-center justify-between self-end rounded-lg px-4 py-2 text-sm font-bold ${
                          cambioFila > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-50 text-slate-500'
                        }`}
                        role="status"
                      >
                        <span>Cambio a devolver</span>
                        <span>{formatoMoneda(cambioFila, fila.moneda)}</span>
                      </div>
                    </div>
                  )}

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

                  <div className="mt-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <IconoMetodo className="h-4 w-4" aria-hidden="true" />
                      {fila.metodo} · {formatoMoneda(montoCents, fila.moneda)}
                      {fila.moneda !== moneda && (
                        <span className="text-slate-400">
                          (equivale a{' '}
                          {formatoMoneda(
                            convertirCentavosEntreDivisas(montoCents, fila.moneda, moneda, tipoCambio),
                            moneda,
                          )}
                          )
                        </span>
                      )}
                    </span>
                    {filas.length > 1 && (
                      <button
                        type="button"
                        className="flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-800"
                        onClick={() => setFilas((prev) => prev.filter((_, i) => i !== indice))}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Estado de la suma y cambio total (Punto 2) */}
        <div className="flex flex-col gap-2" role="status">
          <div
            className={`rounded-lg px-4 py-3 text-sm font-semibold ${
              pagosCuadran ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
            }`}
          >
            {formatoMoneda(sumaPagosBaseCents, moneda)} de {formatoMoneda(totalCents, moneda)}
            {pagosCuadran ? ' — pagos cuadran con el total.' : ' — ajuste los montos hasta igualar el total.'}
          </div>
          {cambioTotalCents > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm">
              <span className="uppercase tracking-wide">Cambio a devolver</span>
              <span className="text-lg font-black">{formatoMoneda(cambioTotalCents, moneda)}</span>
            </div>
          )}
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
            {mutation.isPending ? 'Procesando...' : 'Confirmar cobro'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
