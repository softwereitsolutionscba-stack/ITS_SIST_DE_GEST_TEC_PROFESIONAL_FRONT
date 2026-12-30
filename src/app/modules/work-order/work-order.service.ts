import { Injectable } from '@angular/core';

import { Almacen } from '../../core/datos/almacen';
import type { ListaControl } from './lista-control';

export interface HistorialEntry {
  fecha: string;
  usuario: string;
  de: string | null;
  a: string;
}

/** Pago recibido, aparte de la seña. */
export interface Pago {
  id: string;
  fecha: string;
  importe: number;
  medio: string;
  /** Quién lo cobró. */
  usuario: string;
  registradoEn?: string;
}

/** Datos específicos de un equipo tercerizado */
export interface DatosTercerizado {
  /** Técnico externo que recibe el equipo. Puede quedar vacío si se tercerizó sin asignar. */
  tercerizadorId?: number;
  fechaTercerizacion: string;
  fechaIngreso: string;
  fechaEntregaCliente?: string;
  garantiaTercero?: string;
  garantiaEmpresa?: string;
  fechaGarantiaFin?: string;
  observaciones?: string;
}

export interface WorkOrder {
  id: number;
  nro: number;
  clienteId?: number;
  tecnicoId?: number;
  estado: 'Ingresada' | 'Presupuestada' | 'Aceptada' | 'En Reparación Interna' | 'En Reparación Externa' | 'Lista para entregar' | 'Entregada' | 'Sin Reparación' | 'Cancelada' | 'Abandonado';
  prioridad?: 'Baja' | 'Normal' | 'Alta' | 'Urgente';
  /** Reparación urgente: independiente de la prioridad de la orden. */
  urgente?: boolean;
  /** Snapshot del recargo aplicado; no cambia si se modifica la configuración. */
  precioBase?: number;
  tipoRecargoUrgencia?: 'porcentaje' | 'importeFijo';
  valorRecargoUrgencia?: number;
  recargoUrgencia?: number;
  totalFinal?: number;
  fecha: string;
  nombre: string;
  apellido?: string;
  telefono: string;
  dni?: string;
  domicilio?: string;
  tipoEquipo: string;
  marca: string;
  modelo?: string;
  /** El check define si se recibió algo con el equipo; legacy con texto se considera habilitado. */
  accesoriosHabilitados?: boolean;
  accesorios?: string;
  dejaSim?: boolean;
  dejaMicroSD?: boolean;
  /** El equipo no dejó SIM ni SD; oculta ese bloque en el comprobante. */
  sinDejaSimSD?: boolean;
  falla: string;
  observaciones?: string;
  /** El equipo ingresa sin observaciones (el campo queda deshabilitado). */
  sinObservacionesIngreso?: boolean;
  fechaEntrega?: string;
  tipoBloqueo?: string;
  tieneContrasena?: boolean;
  pin?: string;
  costoEstimado?: number;
  /** El check habilita o no el cobro del costo mínimo de reparación. */
  cobrarCostoMinimo?: boolean;
  /** Costo mínimo obligatorio de reparación al ingresar con Carga directa. */
  costoMinimoReparacion?: number;
  sinCostoPresupuesto?: boolean;
  politicaPresupuesto?: 'cobrar' | 'descontar' | 'noCobrar';
  presupuestoGeneral?: boolean;
  soloPresupuesto?: boolean;
  diasPresupuesto?: number;
  sena?: number;
  costoFinal?: number;
  /** Monto inicial de toda reparación (costo mínimo) asentado en la orden. */
  montoInicialReparacion?: number;
  /** Costo total calculado: monto inicial + presupuesto + valor de reparación. */
  costoTotalCalculado?: number;
  /** Monto total escrito por el usuario (se conserva aunque sea "Sin costo"). */
  montoTotal?: number;
  /** Valor del presupuesto descontado según la política elegida. */
  presupuestoDescontado?: number;
  /** Saldo final a abonar: costo total - seña - presupuesto descontado. */
  saldoPagar?: number;
  observacionesFinales?: string;
  garantia?: string;
  descripcionPresupuesto?: string;
  motivoCierre?: string;
  recibioPor?: string;
  reparadoPor?: string;
  entregadoPor?: string;
  /** Fecha real del retiro; se completa automáticamente al pasar a Entregada. */
  fechaRetiro?: string;
  /** true = retira el cliente; false = retira un tercero con datos completos. */
  retiraCliente?: boolean;
  retiradoPor?: string;
  retiradoApellido?: string;
  retiradoDni?: string;
  retiradoTelefono?: string;
  retiradoRelacion?: string;
  /** Marca de la última actualización de la cotización tras vencer el retiro. */
  cotizacionActualizadaEn?: string;
  cotizacionObservaciones?: string;
  historial?: HistorialEntry[];
  /** Datos específicos de equipos tercerizados */
  datosTercerizado?: DatosTercerizado;
  /** Se cambian solo con `registrarPago` y `quitarPago`. */
  pagos?: Pago[];
  /** Qué funcionaba al recibir el equipo. */
  listaControl?: ListaControl;
}

@Injectable({
  providedIn: 'root'
})
export class WorkOrderService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): WorkOrder[] {
    return this.almacen.lista<WorkOrder>('ordenes');
  }

  getById(id: number): WorkOrder | undefined {
    return this.getAll().find(o => o.id === id);
  }

  save(order: Omit<WorkOrder, 'id' | 'nro'>): Promise<WorkOrder> {
    return this.almacen.crear<WorkOrder>('ordenes', order);
  }

  update(id: number, data: Partial<Omit<WorkOrder, 'id'>>): Promise<WorkOrder> {
    return this.almacen.actualizar<WorkOrder>('ordenes', id, data);
  }

  registrarPago(id: number, pago: Pick<Pago, 'fecha' | 'importe' | 'medio'>): Promise<WorkOrder> {
    return this.almacen.registrarPago<WorkOrder>(id, pago);
  }

  quitarPago(id: number, pagoId: string): Promise<WorkOrder> {
    return this.almacen.quitarPago<WorkOrder>(id, pagoId);
  }

  delete(id: number): Promise<void> {
    return this.almacen.borrar('ordenes', id);
  }

  /** Próximo número estimado; el definitivo lo asigna el servidor al guardar. */
  getNextNumber(): number {
    return this.getAll().reduce((max, o) => Math.max(max, o.nro), 0) + 1;
  }
}
