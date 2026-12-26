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
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Minus, NotebookPen, Plus, Search, ShoppingCart, Trash2, X } from 'lucide-react';
import { catalogoApi } from '../api/catalogo';
import { cajaApi } from '../api/caja';
import type { Producto } from '../types';
import { aCentavos, formatoMXN } from '../lib/dinero';
import { totalCarritoCents, useCarritoStore } from '../stores/carrito';
import { CustomizeModal } from '../components/CustomizeModal';
import { PaymentModal } from '../components/PaymentModal';
import { notificarInfo } from '../stores/toast';
import { useAuthStore } from '../stores/auth';

/**
 * Vista POS:
 *  - Panel izquierdo: buscador + categorías + grid de productos.
 *  - Panel derecho: carrito con líneas, cantidades y total; botón Cobrar.
 *  - "Cobrar" abre el modal de pagos (MXN/USD, hasta 3 filas).
 */
export function PosPage(): JSX.Element {
  const usuario = useAuthStore((s) => s.usuario);
  const puedeVender = usuario?.rol === 'ADMIN' || usuario?.rol === 'GERENTE' || usuario?.rol === 'CAJERO';

  const [busqueda, setBusqueda] = useState('');
  const [categoriaId, setCategoriaId] = useState<string>('todas');
  const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null);

  const [cobroAbierto, setCobroAbierto] = useState(false);

  const items = useCarritoStore((s) => s.items);
  const agregar = useCarritoStore((s) => s.agregar);
  const cambiarCantidad = useCarritoStore((s) => s.cambiarCantidad);
  const quitar = useCarritoStore((s) => s.quitar);
  const vaciar = useCarritoStore((s) => s.vaciar);

  const { data: categorias = [] } = useQuery({
    queryKey: ['categorias', 'pos'],
    queryFn: () => catalogoApi.categorias(true),
  });

  const { data: productos = [], isLoading: cargandoProductos } = useQuery({
    queryKey: ['productos', 'pos'],
    queryFn: () => catalogoApi.productos(true),
  });

  const { data: sesion } = useQuery({
    queryKey: ['sesion-activa'],
    queryFn: () => cajaApi.sesionActiva(),
    refetchInterval: 30000,
  });

  const totalCents = totalCarritoCents(items);

  const productosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      if (categoriaId !== 'todas' && p.categoriaId !== categoriaId) return false;
      if (!texto) return true;
      return (
        p.nombre.toLowerCase().includes(texto) ||
        (p.descripcion ?? '').toLowerCase().includes(texto)
      );
    });
  }, [productos, busqueda, categoriaId]);

  const clickProducto = (producto: Producto): void => {
    if (!puedeVender) {
      notificarInfo('Su rol solo permite consultar; no puede registrar ventas.');
      return;
    }
    if (producto.tieneVariantes || producto.gruposMod.length > 0) {
      setProductoSeleccionado(producto);
      return;
    }
    agregar(producto, null, []);
  };

  return (
    <div className="flex h-full flex-col gap-4 xl:flex-row">
      {/* ============================ Panel izquierdo ============================ */}
      <section className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="card p-4">
          <label htmlFor="buscador-pos" className="sr-only">
            Buscar producto
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="buscador-pos"
              type="search"
              className="input pl-10"
              placeholder="Buscar producto por nombre o descripción..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategoriaId('todas')}
              className={`badge ${categoriaId === 'todas' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              Todas
            </button>
            {categorias.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoriaId(cat.id)}
                className={`badge ${
                  categoriaId === cat.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {cargandoProductos ? (
            <div className="flex h-40 items-center justify-center text-sm font-semibold text-slate-400">
              Cargando catálogo…
            </div>
          ) : productosFiltrados.length === 0 ? (
            <div className="card flex h-40 items-center justify-center p-6 text-center text-sm font-semibold text-slate-400">
              No hay productos activos que coincidan. Configure el catálogo en la sección «Catálogo».
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
              {productosFiltrados.map((producto) => {
                const stock =
                  producto.tieneVariantes
                    ? producto.variantes.reduce((acc, v) => acc + v.stockEspecifico, 0)
                    : producto.stockGeneral;
                const agotado = producto.tieneVariantes ? stock <= 0 : producto.stockGeneral <= 0;
                return (
                  <button
                    key={producto.id}
                    type="button"
                    disabled={agotado}
                    onClick={() => clickProducto(producto)}
                    className="card flex flex-col justify-between gap-2 p-3 text-left transition hover:border-brand-400 hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-brand-600">
                        {producto.categoria?.nombre ?? ''}
                      </p>
                      <p className="mt-1 text-sm font-bold leading-tight text-slate-800">
                        {producto.nombre}
                      </p>
                    </div>
                    <div className="flex items-end justify-between">
                      <span className="text-base font-black text-slate-900">
                        {formatoMXN(aCentavos(producto.precioBaseMXN) ?? 0)}
                      </span>
                      <span
                        className={`badge ${
                          agotado
                            ? 'bg-red-100 text-red-700'
                            : producto.tieneVariantes
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {agotado
                          ? 'Agotado'
                          : producto.tieneVariantes
                            ? `${producto.variantes.length} variantes`
                            : `Stock ${producto.stockGeneral}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ============================ Panel derecho: carrito ============================ */}
      <aside className="card flex w-full shrink-0 flex-col xl:w-[420px]">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <ShoppingCart className="h-5 w-5" aria-hidden="true" />
            Carrito
          </h2>
          {items.length > 0 && (
            <button
              type="button"
              className="text-xs font-bold text-red-600 hover:text-red-800"
              onClick={vaciar}
            >
              Vaciar
            </button>
          )}
        </div>

        <div className="flex max-h-[45vh] flex-1 flex-col gap-2 overflow-y-auto p-3 xl:max-h-none">
          {items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-sm font-semibold text-slate-400">
              Seleccione productos para comenzar la venta.
            </div>
          ) : (
            items.map((item) => (
              <div key={item.key} className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800">{item.nombreProducto}</p>
                    {item.nombreVariante && (
                      <p className="text-xs font-semibold text-brand-700">{item.nombreVariante}</p>
                    )}
                    {item.modificadores.length > 0 && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.modificadores.map((m) => m.nombre).join(', ')}
                      </p>
                    )}
                    {item.notas && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs italic text-slate-400">
                        <NotebookPen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {item.notas}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="text-slate-400 hover:text-red-600"
                    onClick={() => quitar(item.key)}
                    aria-label={`Quitar ${item.nombreProducto}`}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-secondary h-8 w-8 !px-0"
                      onClick={() => cambiarCantidad(item.key, -1)}
                      aria-label="Restar uno"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="w-8 text-center font-bold">{item.cantidad}</span>
                    <button
                      type="button"
                      className="btn btn-secondary h-8 w-8 !px-0"
                      onClick={() => cambiarCantidad(item.key, 1)}
                      aria-label="Sumar uno"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">
                      {formatoMXN(item.precioUnitarioCents)} c/u
                    </p>
                    <p className="font-black text-slate-900">
                      {formatoMXN(item.precioUnitarioCents * item.cantidad)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold uppercase tracking-wide text-slate-500">Total</span>
            <span className="text-2xl font-black text-slate-900">{formatoMXN(totalCents)}</span>
          </div>
          {!sesion && (
            <p className="mb-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              No hay sesión de caja abierta: abra la caja en la sección «Caja» para poder cobrar.
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary w-full py-3 text-base"
            disabled={items.length === 0 || !puedeVender}
            onClick={() => setCobroAbierto(true)}
          >
            <ShoppingCart className="h-5 w-5" aria-hidden="true" />
            Cobrar
          </button>
        </div>
      </aside>

      {/* Modales */}
      <CustomizeModal
        producto={productoSeleccionado}
        abierto={productoSeleccionado !== null}
        onCerrar={() => setProductoSeleccionado(null)}
      />
      <PaymentModal abierto={cobroAbierto} onCerrar={() => setCobroAbierto(false)} sesion={sesion ?? null} />
    </div>
  );
}
