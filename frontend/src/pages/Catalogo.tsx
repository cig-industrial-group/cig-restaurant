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
import { Calculator, CheckCircle2, FolderOpen, Minus, Pencil, Plus, Ban } from 'lucide-react';
import { catalogoApi } from '../api/catalogo';
import type { Categoria, Producto } from '../types';
import { ProductForm } from '../components/ProductForm';
import { aCentavos, formatoMXN } from '../lib/dinero';
import { mensajeDeError } from '../lib/errores';
import { notificarError, notificarExito } from '../stores/toast';

/** Pestaña de categorías: alta, edición, activar/desactivar. */
function Categorias(): JSX.Element {
  const queryClient = useQueryClient();
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: categorias = [] } = useQuery({
    queryKey: ['categorias', 'admin'],
    queryFn: () => catalogoApi.categorias(false),
  });

  const crear = useMutation({
    mutationFn: () => catalogoApi.crearCategoria(nombre.trim()),
    onSuccess: () => {
      notificarExito('Categoría creada.');
      setNombre('');
      void queryClient.invalidateQueries({ queryKey: ['categorias'] });
    },
    onError: (err) => setError(mensajeDeError(err)),
  });

  const alternar = useMutation({
    mutationFn: (categoria: Categoria) =>
      categoria.activo
        ? catalogoApi.desactivarCategoria(categoria.id)
        : catalogoApi.activarCategoria(categoria.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['categorias'] });
      void queryClient.invalidateQueries({ queryKey: ['productos'] });
    },
    onError: (err) => notificarError(mensajeDeError(err)),
  });

  const enviar = (e: React.FormEvent): void => {
    e.preventDefault();
    setError(null);
    if (nombre.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    crear.mutate();
  };

  return (
    <section className="flex flex-col gap-4">
      <form className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end" onSubmit={enviar}>
        <div className="flex-1">
          <label htmlFor="cat-nombre" className="label">
            Nueva categoría
          </label>
          <input
            id="cat-nombre"
            className="input"
            placeholder="Ej. Bebidas"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={crear.isPending}>
          Crear
        </button>
      </form>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {categorias.map((c) => (
          <span
            key={c.id}
            className={`badge items-center gap-2 px-3 py-1.5 ${
              c.activo ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500 line-through'
            }`}
          >
            {c.nombre}
            <button
              type="button"
              className="font-black opacity-60 hover:opacity-100"
              onClick={() => alternar.mutate(c)}
              title={c.activo ? 'Desactivar' : 'Reactivar'}
            >
              {c.activo ? <Minus className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </span>
        ))}
      </div>
    </section>
  );
}

/** Pestaña de productos: listado + formulario dinámico. */
function Productos(): JSX.Element {
  const queryClient = useQueryClient();
  const [formAbierto, setFormAbierto] = useState(false);
  const [productoEditar, setProductoEditar] = useState<Producto | null>(null);

  const { data: categorias = [] } = useQuery({
    queryKey: ['categorias', 'admin'],
    queryFn: () => catalogoApi.categorias(false),
  });
  const { data: productos = [], isLoading } = useQuery({
    queryKey: ['productos', 'admin'],
    queryFn: () => catalogoApi.productos(false),
  });

  const alternar = useMutation({
    mutationFn: (producto: Producto) =>
      producto.activo
        ? catalogoApi.desactivarProducto(producto.id)
        : catalogoApi.activarProducto(producto.id),
    onSuccess: () => {
      notificarExito('Estado del producto actualizado.');
      void queryClient.invalidateQueries({ queryKey: ['productos'] });
    },
    onError: (err) => notificarError(mensajeDeError(err)),
  });

  return (
    <section className="flex flex-col gap-4">
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setProductoEditar(null);
            setFormAbierto(true);
          }}
        >
          + Nuevo producto
        </button>
      </div>

      {isLoading ? (
        <div className="flex h-32 items-center justify-center text-sm font-semibold text-slate-400">
          Cargando productos…
        </div>
      ) : productos.length === 0 ? (
        <div className="card p-8 text-center text-sm font-semibold text-slate-400">
          Aún no hay productos. Cree el primero con «+ Nuevo producto».
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {productos.map((p) => (
            <article key={p.id} className={`card flex flex-col gap-2 p-4 ${!p.activo ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-brand-600">
                    {p.categoria?.nombre ?? '—'}
                  </p>
                  <h3 className="font-bold text-slate-800">{p.nombre}</h3>
                </div>
                <span
                  className={`badge ${p.activo ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}
                >
                  {p.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              {p.descripcion && <p className="text-xs text-slate-500">{p.descripcion}</p>}
              <p className="text-lg font-black text-slate-900">
                {formatoMXN(aCentavos(p.precioBaseMXN) ?? 0)}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {p.tieneVariantes ? (
                  p.variantes.map((v) => (
                    <span key={v.id} className="badge bg-sky-100 text-sky-700">
                      {v.nombre} · stock {v.stockEspecifico}
                    </span>
                  ))
                ) : (
                  <span className="badge bg-slate-100 text-slate-600">Stock general: {p.stockGeneral}</span>
                )}
              </div>
              {p.gruposMod.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {p.gruposMod.map((g) => (
                    <span key={g.id} className="badge bg-amber-100 text-amber-800">
                      {g.nombre} ({g.modificadores.length} mods{g.esObligatorio ? ', obl.' : ''}, máx{' '}
                      {g.maxSeleccion})
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-auto flex gap-2 pt-2">
                <button
                  type="button"
                  className="btn btn-secondary flex-1 !py-1.5 text-xs"
                  onClick={() => {
                    setProductoEditar(p);
                    setFormAbierto(true);
                  }}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn-secondary flex-1 !py-1.5 text-xs"
                  onClick={() => alternar.mutate(p)}
                >
                  {p.activo ? <Ban className="h-4 w-4" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  {p.activo ? 'Desactivar' : 'Reactivar'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ProductForm
        abierto={formAbierto}
        onCerrar={() => {
          setFormAbierto(false);
          setProductoEditar(null);
        }}
        categorias={categorias.filter((c) => c.activo)}
        producto={productoEditar}
      />
    </section>
  );
}

/** Vista Catálogo con pestañas. */
export function CatalogoPage(): JSX.Element {
  const [pestana, setPestana] = useState<'productos' | 'categorias'>('productos');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        {(
          [
            ['productos', 'Productos', Calculator],
            ['categorias', 'Categorías', FolderOpen],
          ] as const
        ).map(([clave, etiqueta, Icono]) => (
          <button
            key={clave}
            type="button"
            onClick={() => setPestana(clave)}
            className={`btn ${pestana === clave ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Icono className="h-5 w-5" aria-hidden="true" />
            {etiqueta}
          </button>
        ))}
      </div>
      {pestana === 'productos' ? <Productos /> : <Categorias />}
    </div>
  );
}
