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
import { ClipboardList, NotebookPen } from 'lucide-react';
import { ventasApi } from '../api/ventas';
import type { EstadoVenta, Venta } from '../types';
import { fechaHora } from '../lib/fecha';
import { formatoMoneda, stringDecimalACentavos } from '../lib/dinero';
import { mensajeDeError } from '../lib/errores';
import { Modal } from '../components/Modal';
import { notificarError, notificarExito } from '../stores/toast';
import { useAuthStore } from '../stores/auth';

/** Detalle de una venta (items congelados + pagos). */
function DetalleVenta({ venta, abierto, onCerrar }: { venta: Venta | null; abierto: boolean; onCerrar: () => void }): JSX.Element | null {
  if (!venta) return null;
  return (
    <Modal titulo={`Venta #${venta.numeroVenta}`} abierto={abierto} onCerrar={onCerrar} ancho="max-w-2xl">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-4 text-sm">
          <p>
            <span className="font-bold">Fecha: </span>
            {fechaHora(venta.fechaHora)}
          </p>
          <p>
            <span className="font-bold">Cajero: </span>
            {venta.usuario?.nombreCompleto ?? '—'}
          </p>
          <p>
            <span className="font-bold">Estado: </span>
            {venta.estado}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">Producto</th>
                <th className="px-3 py-2 text-center">Cant.</th>
                <th className="px-3 py-2 text-right">P. unitario</th>
                <th className="px-3 py-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(venta.items ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-slate-800">{item.producto?.nombre ?? item.productoId}</p>
                    {item.variante?.nombre && (
                      <p className="text-xs text-brand-700">{item.variante.nombre}</p>
                    )}
                    {item.modificadoresAplicados.length > 0 && (
                      <p className="text-xs text-slate-500">
                        {item.modificadoresAplicados.map((m) => m.nombreModificadorCopia).join(', ')}
                      </p>
                    )}
                    {item.notas && (
                      <p className="flex items-center gap-1 text-xs italic text-slate-400">
                        <NotebookPen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {item.notas}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center">{item.cantidad}</td>
                  <td className="px-3 py-2 text-right">
                    {formatoMoneda(stringDecimalACentavos(item.precioUnitarioCongelado), 'MXN')}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold">
                    {formatoMoneda(stringDecimalACentavos(item.subtotal), 'MXN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-1 text-sm">
          {(venta.pagos ?? []).map((pago) => (
            <p key={pago.id} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span>
                {pago.metodo}
                {pago.metodo === 'TARJETA' && pago.codigoAutorizacion ? ` · Aut. ${pago.codigoAutorizacion}` : ''}
                {pago.metodo === 'TRANSFERENCIA' && pago.folioOperacion ? ` · Folio ${pago.folioOperacion}` : ''}
              </span>
              <span className="font-bold">
                {formatoMoneda(stringDecimalACentavos(pago.montoPagado), venta.moneda)}
              </span>
            </p>
          ))}
          <p className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-3 text-white">
            <span className="text-sm font-semibold uppercase tracking-wide">Total ({venta.moneda})</span>
            <span className="text-xl font-black">
              {formatoMoneda(stringDecimalACentavos(venta.montoTotal), venta.moneda)}
            </span>
          </p>
          {venta.tipoCambio && (
            <p className="text-right text-xs text-slate-400">
              Tipo de cambio: {venta.tipoCambio} MXN/USD
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

/**
 * Vista Ventas: historial con filtro por estado, detalle y anulación
 * (solo GERENTE/ADMIN; el backend también lo valida).
 */
export function VentasPage(): JSX.Element {
  const usuario = useAuthStore((s) => s.usuario);
  const puedeAnular = usuario?.rol === 'ADMIN' || usuario?.rol === 'GERENTE';
  const queryClient = useQueryClient();

  const [estado, setEstado] = useState<'TODAS' | EstadoVenta>('TODAS');
  const [detalle, setDetalle] = useState<Venta | null>(null);
  const [anularObjetivo, setAnularObjetivo] = useState<Venta | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['ventas', estado],
    queryFn: () => ventasApi.listar({ estado: estado === 'TODAS' ? undefined : estado, limite: 200 }),
  });

  const anular = useMutation({
    mutationFn: (id: string) => ventasApi.anular(id),
    onSuccess: () => {
      notificarExito('Venta anulada y stock restaurado.');
      setAnularObjetivo(null);
      void queryClient.invalidateQueries({ queryKey: ['ventas'] });
      void queryClient.invalidateQueries({ queryKey: ['sesion-activa'] });
    },
    onError: (err) => notificarError(mensajeDeError(err)),
  });

  const ventas = data?.ventas ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <ClipboardList className="h-5 w-5" aria-hidden="true" />
          Historial de ventas
        </h1>
        <select
          className="input max-w-[200px]"
          value={estado}
          onChange={(e) => setEstado(e.target.value as 'TODAS' | EstadoVenta)}
          aria-label="Filtrar por estado"
        >
          <option value="TODAS">Todas</option>
          <option value="COMPLETADA">Completadas</option>
          <option value="ANULADA">Anuladas</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center text-sm font-semibold text-slate-400">
          Cargando ventas…
        </div>
      ) : ventas.length === 0 ? (
        <div className="card p-8 text-center text-sm font-semibold text-slate-400">
          No hay ventas registradas.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Fecha y hora</th>
                <th className="px-3 py-2">Cajero</th>
                <th className="px-3 py-2 text-center">Items</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-center">Estado</th>
                <th className="px-3 py-2 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ventas.map((venta) => (
                <tr key={venta.id} className={venta.estado === 'ANULADA' ? 'opacity-60' : ''}>
                  <td className="px-3 py-2 font-black text-slate-700">{venta.numeroVenta}</td>
                  <td className="px-3 py-2">{fechaHora(venta.fechaHora)}</td>
                  <td className="px-3 py-2">{venta.usuario?.nombreCompleto ?? '—'}</td>
                  <td className="px-3 py-2 text-center">{venta.items?.length ?? 0}</td>
                  <td className="px-3 py-2 text-right font-bold">
                    {formatoMoneda(stringDecimalACentavos(venta.montoTotal), venta.moneda)}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span
                      className={`badge ${
                        venta.estado === 'COMPLETADA'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {venta.estado}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        className="text-xs font-bold text-brand-600 hover:text-brand-800"
                        onClick={() => setDetalle(venta)}
                      >
                        Ver
                      </button>
                      {puedeAnular && venta.estado === 'COMPLETADA' && (
                        <button
                          type="button"
                          className="text-xs font-bold text-red-600 hover:text-red-800"
                          onClick={() => setAnularObjetivo(venta)}
                        >
                          Anular
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-slate-400">
        {data?.total ?? 0} venta(s) en total (se muestran las últimas 200).
      </p>

      <DetalleVenta venta={detalle} abierto={detalle !== null} onCerrar={() => setDetalle(null)} />

      {/* Confirmación de anulación */}
      <Modal
        titulo="Anular venta"
        abierto={anularObjetivo !== null}
        onCerrar={() => setAnularObjetivo(null)}
      >
        {anularObjetivo && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-slate-600">
              ¿Confirma la anulación de la venta{' '}
              <span className="font-black text-slate-900">#{anularObjetivo.numeroVenta}</span> por{' '}
              {formatoMoneda(stringDecimalACentavos(anularObjetivo.montoTotal), anularObjetivo.moneda)}? El stock
              de sus productos será restaurado y la venta quedará marcada como ANULADA (no se elimina).
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setAnularObjetivo(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => anular.mutate(anularObjetivo.id)}
                disabled={anular.isPending}
              >
                {anular.isPending ? 'Anulando…' : 'Sí, anular venta'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
