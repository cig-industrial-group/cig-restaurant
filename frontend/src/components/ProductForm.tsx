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
import { Modal } from './Modal';
import { catalogoApi, type ProductoPayload } from '../api/catalogo';
import type { Categoria, Producto } from '../types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { inputACentavos } from '../lib/dinero';
import { mensajeDeError } from '../lib/errores';
import { notificarError, notificarExito } from '../stores/toast';

interface VarianteForm {
  nombre: string;
  ajustePrecio: string;
  stockEspecifico: string;
}

interface ModificadorForm {
  nombre: string;
  precioAdicional: string;
}

interface GrupoForm {
  nombre: string;
  esObligatorio: boolean;
  maxSeleccion: string;
  modificadores: ModificadorForm[];
}

const VACIO: () => {
  nombre: string;
  descripcion: string;
  categoriaId: string;
  precioBaseMXN: string;
  costo: string;
  stockGeneral: string;
  variantes: VarianteForm[];
  grupos: GrupoForm[];
} = () => ({
  nombre: '',
  descripcion: '',
  categoriaId: '',
  precioBaseMXN: '',
  costo: '0.00',
  stockGeneral: '0',
  variantes: [],
  grupos: [],
});

const nuevaVariante = (): VarianteForm => ({ nombre: '', ajustePrecio: '0.00', stockEspecifico: '0' });
const nuevoModificador = (): ModificadorForm => ({ nombre: '', precioAdicional: '0.00' });
const nuevoGrupo = (): GrupoForm => ({
  nombre: '',
  esObligatorio: false,
  maxSeleccion: '1',
  modificadores: [nuevoModificador()],
});

interface ProductFormProps {
  abierto: boolean;
  onCerrar: () => void;
  categorias: Categoria[];
  producto?: Producto | null;
}

/**
 * Formulario dinámico de alta/edición de producto: datos base, N variantes
 * y N grupos de modificadores con sus reglas (obligatorio / max selección).
 * Guarda todo junto en una sola llamada a la API.
 */
export function ProductForm({ abierto, onCerrar, categorias, producto }: ProductFormProps): JSX.Element {
  const esEdicion = !!producto;
  const [form, setForm] = useState(VACIO());
  const [error, setError] = useState<string | null>(null);
  const [inicializado, setInicializado] = useState(false);
  const queryClient = useQueryClient();

  // Prefill diferido cuando se edita (el modal se mantiene montado).
  if (abierto && !inicializado) {
    if (producto) {
      setForm({
        nombre: producto.nombre,
        descripcion: producto.descripcion ?? '',
        categoriaId: producto.categoriaId,
        precioBaseMXN: producto.precioBaseMXN,
        costo: producto.costo,
        stockGeneral: String(producto.stockGeneral),
        variantes: producto.variantes.map((v) => ({
          nombre: v.nombre,
          ajustePrecio: v.ajustePrecio,
          stockEspecifico: String(v.stockEspecifico),
        })),
        grupos: producto.gruposMod.map((g) => ({
          nombre: g.nombre,
          esObligatorio: g.esObligatorio,
          maxSeleccion: String(g.maxSeleccion),
          modificadores: g.modificadores.map((m) => ({
            nombre: m.nombre,
            precioAdicional: m.precioAdicional,
          })),
        })),
      });
    } else {
      setForm(VACIO());
    }
    setError(null);
    setInicializado(true);
  }
  if (!abierto && inicializado) {
    setInicializado(false);
  }

  const mutation = useMutation({
    mutationFn: (payload: ProductoPayload) =>
      esEdicion && producto
        ? catalogoApi.actualizarProducto(producto.id, payload)
        : catalogoApi.crearProducto(payload),
    onSuccess: () => {
      notificarExito(esEdicion ? 'Producto actualizado.' : 'Producto creado.');
      setInicializado(false);
      setForm(VACIO());
      void queryClient.invalidateQueries({ queryKey: ['productos'] });
      onCerrar();
    },
    onError: (err) => {
      setError(mensajeDeError(err));
      notificarError(mensajeDeError(err));
    },
  });

  const setCampo = (campo: keyof ReturnType<typeof VACIO>, valor: string): void => {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  };

  const montoOK = (v: string): boolean => v.trim() !== '' && inputACentavos(v) !== null;

  const construirPayload = (): ProductoPayload | null => {
    if (form.nombre.trim().length < 2) return null;
    if (!form.categoriaId) return null;
    if (!montoOK(form.precioBaseMXN) || !montoOK(form.costo)) return null;

    const variantes = form.variantes.map((v) => ({
      nombre: v.nombre.trim(),
      ajustePrecio: ((inputACentavos(v.ajustePrecio) ?? 0) / 100).toFixed(2),
      stockEspecifico: Number(v.stockEspecifico) || 0,
    }));
    if (variantes.some((v) => v.nombre.length === 0)) return null;

    const grupos = form.grupos.map((g) => {
      const max = Number(g.maxSeleccion) || 1;
      return {
        nombre: g.nombre.trim(),
        esObligatorio: g.esObligatorio,
        maxSeleccion: Math.max(1, max),
        modificadores: g.modificadores.map((m) => ({
          nombre: m.nombre.trim(),
          precioAdicional: ((inputACentavos(m.precioAdicional) ?? 0) / 100).toFixed(2),
        })),
      };
    });
    if (grupos.some((g) => g.nombre.length === 0)) return null;
    if (grupos.some((g) => g.modificadores.length === 0 || g.modificadores.some((m) => m.nombre.length === 0))) {
      return null;
    }

    return {
      categoriaId: form.categoriaId,
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || undefined,
      precioBaseMXN: ((inputACentavos(form.precioBaseMXN) ?? 0) / 100).toFixed(2),
      costo: ((inputACentavos(form.costo) ?? 0) / 100).toFixed(2),
      stockGeneral: Number(form.stockGeneral) || 0,
      tieneVariantes: variantes.length > 0,
      variantes,
      gruposMod: grupos,
    };
  };

  const guardar = (): void => {
    setError(null);
    const payload = construirPayload();
    if (!payload) {
      setError(
        'Revise el formulario: nombre (mín. 2 caracteres), categoría, montos válidos, y cada variante/grupo/modificador con nombre.',
      );
      return;
    }
    mutation.mutate(payload);
  };

  // ---------------------------------------------------------------- renombres cortos
  const variantes = form.variantes;
  const grupos = form.grupos;

  return (
    <Modal
      titulo={esEdicion ? `Editar: ${producto?.nombre}` : 'Nuevo producto'}
      abierto={abierto}
      onCerrar={() => {
        setInicializado(false);
        setForm(VACIO());
        onCerrar();
      }}
      ancho="max-w-3xl"
    >
      <div className="flex flex-col gap-5">
        {/* Datos base */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="pf-nombre" className="label">
              Nombre *
            </label>
            <input
              id="pf-nombre"
              className="input"
              value={form.nombre}
              onChange={(e) => setCampo('nombre', e.target.value)}
              placeholder="Ej. Tacos de birria"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-desc" className="label">
              Descripción
            </label>
            <textarea
              id="pf-desc"
              className="input"
              rows={2}
              maxLength={500}
              value={form.descripcion}
              onChange={(e) => setCampo('descripcion', e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="pf-categoria" className="label">
              Categoría *
            </label>
            <select
              id="pf-categoria"
              className="input"
              value={form.categoriaId}
              onChange={(e) => setCampo('categoriaId', e.target.value)}
            >
              <option value="">Seleccione…</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-precio" className="label">
                Precio base (MXN) *
              </label>
              <input
                id="pf-precio"
                className="input"
                inputMode="decimal"
                value={form.precioBaseMXN}
                onChange={(e) => setCampo('precioBaseMXN', e.target.value)}
                placeholder="150.00"
              />
            </div>
            <div>
              <label htmlFor="pf-costo" className="label">
                Costo (MXN) *
              </label>
              <input
                id="pf-costo"
                className="input"
                inputMode="decimal"
                value={form.costo}
                onChange={(e) => setCampo('costo', e.target.value)}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pf-stock" className="label">
              Stock general (sin variantes) *
            </label>
            <input
              id="pf-stock"
              className="input"
              inputMode="numeric"
              value={form.stockGeneral}
              onChange={(e) => setCampo('stockGeneral', e.target.value)}
            />
          </div>
        </div>

        {/* Variantes */}
        <section className="rounded-xl border border-slate-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold text-slate-700">Variantes ({variantes.length})</h3>
            <button
              type="button"
              className="text-sm font-bold text-brand-600 hover:text-brand-800"
              onClick={() => setForm((p) => ({ ...p, variantes: [...p.variantes, nuevaVariante()] }))}
            >
              + Agregar variante
            </button>
          </div>
          {variantes.length === 0 ? (
            <p className="text-xs text-slate-400">
              Sin variantes: el producto se vende con su precio base y usa el stock general.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {variantes.map((v, i) => (
                <div key={i} className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-[1fr_110px_110px_auto]">
                  <input
                    className="input"
                    placeholder="Nombre (ej. Grande)"
                    value={v.nombre}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        variantes: p.variantes.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)),
                      }))
                    }
                    aria-label={`Nombre variante ${i + 1}`}
                  />
                  <input
                    className="input"
                    placeholder="Ajuste $"
                    inputMode="decimal"
                    value={v.ajustePrecio}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        variantes: p.variantes.map((x, j) => (j === i ? { ...x, ajustePrecio: e.target.value } : x)),
                      }))
                    }
                    aria-label={`Ajuste de precio variante ${i + 1}`}
                  />
                  <input
                    className="input"
                    placeholder="Stock"
                    inputMode="numeric"
                    value={v.stockEspecifico}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        variantes: p.variantes.map((x, j) =>
                          j === i ? { ...x, stockEspecifico: e.target.value } : x,
                        ),
                      }))
                    }
                    aria-label={`Stock variante ${i + 1}`}
                  />
                  <button
                    type="button"
                    className="text-xs font-bold text-red-500 hover:text-red-700"
                    onClick={() =>
                      setForm((p) => ({ ...p, variantes: p.variantes.filter((_, j) => j !== i) }))
                    }
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Grupos de modificadores */}
        <section className="rounded-xl border border-slate-200 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold text-slate-700">Grupos de modificadores ({grupos.length})</h3>
            <button
              type="button"
              className="text-sm font-bold text-brand-600 hover:text-brand-800"
              onClick={() => setForm((p) => ({ ...p, grupos: [...p.grupos, nuevoGrupo()] }))}
            >
              + Agregar grupo
            </button>
          </div>
          {grupos.length === 0 ? (
            <p className="text-xs text-slate-400">
              Sin grupos: el producto no tendrá personalizaciones en el POS.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {grupos.map((g, i) => (
                <div key={i} className="rounded-xl bg-slate-50 p-3">
                  <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
                    <input
                      className="input"
                      placeholder="Nombre del grupo (ej. Salsas)"
                      value={g.nombre}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          grupos: p.grupos.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)),
                        }))
                      }
                      aria-label={`Nombre grupo ${i + 1}`}
                    />
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-brand-600"
                        checked={g.esObligatorio}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            grupos: p.grupos.map((x, j) =>
                              j === i ? { ...x, esObligatorio: e.target.checked } : x,
                            ),
                          }))
                        }
                      />
                      Obligatorio
                    </label>
                    <input
                      className="input !w-24"
                      inputMode="numeric"
                      title="Máximo de selecciones"
                      value={g.maxSeleccion}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          grupos: p.grupos.map((x, j) => (j === i ? { ...x, maxSeleccion: e.target.value } : x)),
                        }))
                      }
                      aria-label={`Máximo de selecciones grupo ${i + 1}`}
                    />
                    <button
                      type="button"
                      className="text-xs font-bold text-red-500 hover:text-red-700"
                      onClick={() => setForm((p) => ({ ...p, grupos: p.grupos.filter((_, j) => j !== i) }))}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-col gap-2">
                    {g.modificadores.map((m, k) => (
                      <div key={k} className="grid grid-cols-[1fr_120px_auto] gap-2">
                        <input
                          className="input"
                          placeholder="Modificador (ej. Salsa roja)"
                          value={m.nombre}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              grupos: p.grupos.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      modificadores: x.modificadores.map((y, l) =>
                                        l === k ? { ...y, nombre: e.target.value } : y,
                                      ),
                                    }
                                  : x,
                              ),
                            }))
                          }
                          aria-label={`Nombre modificador ${k + 1} del grupo ${i + 1}`}
                        />
                        <input
                          className="input"
                          placeholder="Precio +"
                          inputMode="decimal"
                          value={m.precioAdicional}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              grupos: p.grupos.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      modificadores: x.modificadores.map((y, l) =>
                                        l === k ? { ...y, precioAdicional: e.target.value } : y,
                                      ),
                                    }
                                  : x,
                              ),
                            }))
                          }
                          aria-label={`Precio modificador ${k + 1} del grupo ${i + 1}`}
                        />
                        <button
                          type="button"
                          className="text-xs font-bold text-red-500 hover:text-red-700"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              grupos: p.grupos.map((x, j) =>
                                j === i ? { ...x, modificadores: x.modificadores.filter((_, l) => l !== k) } : x,
                              ),
                            }))
                          }
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="self-start text-xs font-bold text-brand-600 hover:text-brand-800"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          grupos: p.grupos.map((x, j) =>
                            j === i ? { ...x, modificadores: [...x.modificadores, nuevoModificador()] } : x,
                          ),
                        }))
                      }
                    >
                      + Modificador
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setInicializado(false);
              setForm(VACIO());
              onCerrar();
            }}
          >
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={guardar} disabled={mutation.isPending}>
            {mutation.isPending ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear producto'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
