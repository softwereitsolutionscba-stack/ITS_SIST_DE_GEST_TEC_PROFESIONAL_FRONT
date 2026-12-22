import { Injectable } from '@angular/core';

export interface HistorialEntry {
  fecha: string;
  usuario: string;
  de: string | null;
  a: string;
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
}

@Injectable({
  providedIn: 'root'
})
export class WorkOrderService {
  private storageKey = 'work_orders';

  getAll(): WorkOrder[] {
    const data = localStorage.getItem(this.storageKey);
    const orders: WorkOrder[] = data ? JSON.parse(data) : [];
    let migrated = false;
    orders.forEach(o => {
      if ((o.estado as string) === 'En Reparación') {
        o.estado = 'En Reparación Interna';
        migrated = true;
      }
      if ((o.estado as string) === 'Lista') {
        o.estado = 'Lista para entregar';
        migrated = true;
      }
      if ((o.estado as string) === 'Confirmada') {
        o.estado = 'Aceptada';
        migrated = true;
      }
      (o.historial ?? []).forEach(h => {
        if (h.de === 'Confirmada') h.de = 'Aceptada';
        if (h.a === 'Confirmada') h.a = 'Aceptada';
      });
    });
    if (migrated) localStorage.setItem(this.storageKey, JSON.stringify(orders));
    return orders;
  }

  getById(id: number): WorkOrder | undefined {
    return this.getAll().find(o => o.id === id);
  }

  save(order: Omit<WorkOrder, 'id' | 'nro'>): WorkOrder {
    const orders = this.getAll();
    const maxNro = orders.reduce((max, o) => (o.nro > max ? o.nro : max), 0);
    const newOrder: WorkOrder = {
      id: Date.now(),
      nro: maxNro + 1,
      ...order
    };
    orders.push(newOrder);
    localStorage.setItem(this.storageKey, JSON.stringify(orders));
    return newOrder;
  }

  update(id: number, data: Partial<Omit<WorkOrder, 'id'>>): WorkOrder {
    const orders = this.getAll();
    const idx = orders.findIndex(o => o.id === id);
    if (idx === -1) throw new Error(`WorkOrder ${id} not found`);
    orders[idx] = { ...orders[idx], ...data };
    localStorage.setItem(this.storageKey, JSON.stringify(orders));
    return orders[idx];
  }

  delete(id: number): void {
    const orders = this.getAll().filter(o => o.id !== id);
    localStorage.setItem(this.storageKey, JSON.stringify(orders));
  }

  getNextNumber(): number {
    const orders = this.getAll();
    if (orders.length === 0) return 1;
    return Math.max(...orders.map(o => o.nro)) + 1;
  }
}
