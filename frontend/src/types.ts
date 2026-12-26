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

// ============================================================================
// NOTA SOBRE DINERO: Prisma serializa los campos Decimal como STRING.
// Por eso todos los montes llegan como string y se operan en CENTAVOS
// enteros (ver lib/dinero.ts) para evitar errores de redondeo binario.
// ============================================================================

export type Rol = 'ADMIN' | 'GERENTE' | 'CAJERO' | 'COCINA';
export type Moneda = 'MXN' | 'USD';
export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA';
export type EstadoVenta = 'COMPLETADA' | 'ANULADA';

export interface Usuario {
  id: string;
  email: string;
  nombreCompleto: string;
  rol: Rol;
  activo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Categoria {
  id: string;
  nombre: string;
  activo: boolean;
}

export interface Variante {
  id: string;
  productoId: string;
  nombre: string;
  ajustePrecio: string;
  stockEspecifico: number;
}

export interface Modificador {
  id: string;
  grupoId: string;
  nombre: string;
  precioAdicional: string;
}

export interface GrupoModificador {
  id: string;
  productoId: string;
  nombre: string;
  esObligatorio: boolean;
  maxSeleccion: number;
  modificadores: Modificador[];
}

export interface Producto {
  id: string;
  categoriaId: string;
  categoria?: Categoria;
  nombre: string;
  descripcion?: string | null;
  precioBaseMXN: string;
  costo: string;
  stockGeneral: number;
  tieneVariantes: boolean;
  activo: boolean;
  variantes: Variante[];
  gruposMod: GrupoModificador[];
}

export interface ModificadorAplicado {
  id: string;
  modificadorIdOriginal: string;
  nombreModificadorCopia: string;
  precioCobradoCopia: string;
}

export interface ItemVenta {
  id: string;
  ventaId: string;
  productoId: string;
  producto?: { nombre: string };
  varianteId?: string | null;
  variante?: { nombre: string } | null;
  cantidad: number;
  precioUnitarioCongelado: string;
  subtotal: string;
  notas?: string | null;
  modificadoresAplicados: ModificadorAplicado[];
}

export interface PagoVenta {
  id: string;
  ventaId: string;
  metodo: MetodoPago;
  /** Divisa independiente de cada pago (Punto 1). */
  moneda: Moneda;
  montoPagado: string;
  /** Monto que entregó el cliente en la divisa del pago (Punto 2). */
  montoRecibido: string;
  /** Cambio a devolver: montoRecibido - montoPagado (Punto 2). */
  cambio: string;
  codigoAutorizacion?: string | null;
  folioOperacion?: string | null;
}

export interface Venta {
  id: string;
  numeroVenta: number;
  usuarioId: string;
  usuario?: { nombreCompleto: string };
  cierreCajaId?: string | null;
  montoTotal: string;
  moneda: Moneda;
  tipoCambio?: string | null;
  estado: EstadoVenta;
  fechaHora: string;
  items?: ItemVenta[];
  pagos?: PagoVenta[];
}

export interface GastoSesion {
  id: string;
  descripcion: string;
  monto: string;
  moneda: Moneda;
  fechaHora: string;
  usuarioNombre: string;
}

export interface ResumenCaja {
  ventasEfectivoMXN: string;
  ventasEfectivoUSD: string;
  gastosMXN: string;
  gastosUSD: string;
  esperadoMXN: string;
  esperadoUSD: string;
}

export interface SesionCaja {
  id: string;
  usuarioId: string;
  usuarioNombre: string;
  fechaApertura: string;
  aperturaMXN: string;
  aperturaUSD: string;
  tipoCambioDia: string;
  resumen: ResumenCaja;
  gastos: GastoSesion[];
}

export interface CierreCajaHistorial {
  id: string;
  usuario?: { nombreCompleto: string };
  aperturaMXN: string;
  aperturaUSD: string;
  tipoCambioDia: string;
  totalVentasEfectivoMXN: string;
  totalVentasEfectivoUSD: string;
  totalGastosMXN: string;
  efectivoEsperadoMXN: string;
  efectivoEsperadoUSD: string;
  efectivoRealMXN: string;
  efectivoRealUSD: string;
  diferenciaMXN: string;
  diferenciaUSD: string;
  notasCierre?: string | null;
  fechaApertura: string;
  fechaCierre?: string | null;
  gastos?: GastoOperativoConUsuario[];
}

export interface GastoOperativoConUsuario {
  id: string;
  descripcion: string;
  monto: string;
  moneda: Moneda;
  fechaHora: string;
  usuario?: { nombreCompleto: string };
}

export interface ConfiguracionItem {
  id: string;
  clave: string;
  valor: string;
  descripcion?: string | null;
}
