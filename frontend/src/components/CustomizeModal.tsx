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
import { Modal } from './Modal';
import type { Modificador, Producto, Variante } from '../types';
import { useCarritoStore } from '../stores/carrito';
import { aCentavos, formatoMXN } from '../lib/dinero';

interface CustomizeModalProps {
  producto: Producto | null;
  abierto: boolean;
  onCerrar: () => void;
}

/**
 * Modal de personalización: selección de variante (si aplica) y de
 * modificadores por grupo (respetando esObligatorio y maxSeleccion),
 * cantidad y notas. Al aceptar, agrega la línea al carrito del POS.
 */
export function CustomizeModal({ producto, abierto, onCerrar }: CustomizeModalProps): JSX.Element {
  const agregar = useCarritoStore((s) => s.agregar);

  const [varianteId, setVarianteId] = useState<string | null>(null);
  const [seleccionados, setSeleccionados] = useState<Record<string, boolean>>({});
  const [cantidad, setCantidad] = useState(1);
  const [notas, setNotas] = useState('');
  const [error, setError] = useState<string | null>(null);

  const reset = (): void => {
    setVarianteId(null);
    setSeleccionados({});
    setCantidad(1);
    setNotas('');
    setError(null);
  };

  const cerrar = (): void => {
    reset();
    onCerrar();
  };

  const seleccionadosDelGrupo = useMemo(
    () =>
      (producto?.gruposMod ?? []).map((grupo) =>
        grupo.modificadores.filter((m) => seleccionados[m.id]).length,
      ),
    [producto, seleccionados],
  );

  if (!producto) {
    return (
      <Modal titulo="" abierto={abierto} onCerrar={cerrar}>
        <></>
      </Modal>
    );
  }

  const baseCents = aCentavos(producto.precioBaseMXN) ?? 0;
  const variante = (producto.variantes ?? []).find((v) => v.id === varianteId) ?? null;
  const ajusteCents = variante ? aCentavos(variante.ajustePrecio) ?? 0 : 0;
  const modsCents = Object.entries(seleccionados).reduce((acc, [id, activo]) => {
    if (!activo) return acc;
    for (const grupo of producto.gruposMod) {
      const mod = grupo.modificadores.find((m) => m.id === id);
      if (mod) return acc + (aCentavos(mod.precioAdicional) ?? 0);
    }
    return acc;
  }, 0);
  const precioUnitarioCents = baseCents + ajusteCents + modsCents;

  const alternarModificador = (grupoIndice: number, mod: Modificador): void => {
    setError(null);
    setSeleccionados((prev) => {
      const activo = !!prev[mod.id];
      if (!activo) {
        const grupo = producto.gruposMod[grupoIndice];
        if (seleccionadosDelGrupo[grupoIndice] >= grupo.maxSeleccion) {
          setError(`"${grupo.nombre}" permite máximo ${grupo.maxSeleccion} selección(es).`);
          return prev;
        }
      }
      return { ...prev, [mod.id]: !activo };
    });
  };

  const confirmar = (): void => {
    if (producto.tieneVariantes && !varianteId) {
      setError('Seleccione una variante antes de continuar.');
      return;
    }
    for (const grupo of producto.gruposMod) {
      const total = grupo.modificadores.filter((m) => seleccionados[m.id]).length;
      if (grupo.esObligatorio && total === 0) {
        setError(`El grupo "${grupo.nombre}" es obligatorio.`);
        return;
      }
      if (total > grupo.maxSeleccion) {
        setError(`"${grupo.nombre}" permite máximo ${grupo.maxSeleccion} selección(es).`);
        return;
      }
    }

    const mods: Modificador[] = producto.gruposMod
      .flatMap((g) => g.modificadores)
      .filter((m) => seleccionados[m.id]);

    const varianteElegida: Variante | null = variante;
    agregar(producto, varianteElegida, mods, notas.trim() || null, cantidad);
    reset();
    onCerrar();
  };

  return (
    <Modal titulo={producto.nombre} abierto={abierto} onCerrar={cerrar} ancho="max-w-xl">
      <div className="flex flex-col gap-5">
        {producto.descripcion && (
          <p className="text-sm text-slate-600">{producto.descripcion}</p>
        )}

        {/* Variantes */}
        {producto.tieneVariantes && (
          <div>
            <p className="label">Variante (obligatoria)</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {producto.variantes.map((v) => {
                const activo = varianteId === v.id;
                const ajuste = aCentavos(v.ajustePrecio) ?? 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVarianteId(v.id)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                      activo
                        ? 'border-brand-600 bg-brand-50 text-brand-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
                    }`}
                  >
                    <span>
                      {v.nombre}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        (stock: {v.stockEspecifico})
                      </span>
                    </span>
                    <span className="text-xs">
                      {ajuste === 0 ? '—' : `${ajuste > 0 ? '+' : ''}${formatoMXN(ajuste)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Grupos de modificadores */}
        {producto.gruposMod.map((grupo, indice) => (
          <div key={grupo.id}>
            <p className="label">
              {grupo.nombre}
              {grupo.esObligatorio ? ' *' : ''} · máx. {grupo.maxSeleccion}
            </p>
            <div className="flex flex-col gap-2">
              {grupo.modificadores.map((mod) => {
                const activo = !!seleccionados[mod.id];
                return (
                  <label
                    key={mod.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-sm transition-colors ${
                      activo
                        ? 'border-brand-600 bg-brand-50'
                        : 'border-slate-300 bg-white hover:border-brand-400'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-brand-600"
                        checked={activo}
                        onChange={() => alternarModificador(indice, mod)}
                      />
                      <span className="font-semibold text-slate-700">{mod.nombre}</span>
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {formatoMXN(aCentavos(mod.precioAdicional) ?? 0)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}

        {/* Notas */}
        <div>
          <label htmlFor="notas-item" className="label">
            Notas para cocina (opcional)
          </label>
          <textarea
            id="notas-item"
            className="input"
            rows={2}
            maxLength={300}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Ej. sin cebolla, término medio…"
          />
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700" role="alert">
            {error}
          </p>
        )}

        {/* Pie: cantidad + total + confirmar */}
        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="label mb-0">Cantidad</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="btn btn-secondary h-9 w-9 !px-0"
                onClick={() => setCantidad((c) => Math.max(1, c - 1))}
                aria-label="Restar"
              >
                −
              </button>
              <span className="w-10 text-center font-bold">{cantidad}</span>
              <button
                type="button"
                className="btn btn-secondary h-9 w-9 !px-0"
                onClick={() => setCantidad((c) => Math.min(999, c + 1))}
                aria-label="Sumar"
              >
                +
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Unitario</p>
              <p className="text-lg font-black text-slate-900">{formatoMXN(precioUnitarioCents)}</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={confirmar}>
              Agregar al carrito
            </button>
          </div>
        </div>
        {/* La cantidad seleccionada se multiplica al agregar (una línea por clic). */}
        <p className="text-xs text-slate-400">
          Se agregarán {cantidad} × {formatoMXN(precioUnitarioCents)} al carrito.
        </p>
      </div>
    </Modal>
  );
}
