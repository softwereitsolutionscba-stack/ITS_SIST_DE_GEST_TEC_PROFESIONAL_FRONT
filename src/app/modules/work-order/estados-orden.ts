import type { WorkOrder } from './work-order.service';

type Estado = WorkOrder['estado'];
export interface PasoEstado { estado: Estado; label: string; icon: string; tipo: 'avance' | 'cierre' | 'cancelar'; }

/** A qué estados se puede pasar desde cada uno. */
export const TRANSICIONES: Record<Estado, PasoEstado[]> = {
  'Ingresada': [
    { estado: 'Presupuestada',         label: 'Presupuestar',       icon: 'request_quote',  tipo: 'avance'   },
    { estado: 'Sin Reparación',        label: 'Sin reparación',     icon: 'build_circle',   tipo: 'cierre'   },
    { estado: 'Cancelada',             label: 'Cancelar orden',     icon: 'cancel',         tipo: 'cancelar' }
  ],
  'Presupuestada': [
    { estado: 'Aceptada',              label: 'Aceptar',            icon: 'check_circle',   tipo: 'avance'   },
    { estado: 'Cancelada',             label: 'Cancelar orden',     icon: 'cancel',         tipo: 'cancelar' }
  ],
  'Aceptada': [
    { estado: 'En Reparación Interna', label: 'Reparación interna', icon: 'build',          tipo: 'avance'   },
    { estado: 'En Reparación Externa', label: 'Reparación externa', icon: 'send',           tipo: 'avance'   }
  ],
  'En Reparación Interna': [
    { estado: 'Lista para entregar',   label: 'Marcar lista',       icon: 'inventory_2',    tipo: 'avance'   }
  ],
  'En Reparación Externa': [
    { estado: 'Lista para entregar',   label: 'Marcar lista',       icon: 'inventory_2',    tipo: 'avance'   }
  ],
  'Lista para entregar': [
    { estado: 'Entregada',             label: 'Registrar entrega',  icon: 'local_shipping', tipo: 'avance'   },
    { estado: 'Abandonado',            label: 'Marcar abandonado',  icon: 'flag',           tipo: 'cancelar' }
  ],
  'Entregada':      [],
  'Sin Reparación': [],
  'Cancelada':      [],
  'Abandonado':     []
};

/** Columnas del tablero. «En reparación» junta la interna y la externa. */
export const COLUMNAS_TABLERO: { titulo: string; estados: Estado[]; color: string }[] = [
  { titulo: 'Ingresada',     estados: ['Ingresada'],                                       color: '#3b82f6' },
  { titulo: 'Presupuestada', estados: ['Presupuestada'],                                   color: '#f59e0b' },
  { titulo: 'Aceptada',      estados: ['Aceptada'],                                        color: '#7c3aed' },
  { titulo: 'En reparación', estados: ['En Reparación Interna', 'En Reparación Externa'],  color: '#f97316' },
  { titulo: 'Lista',         estados: ['Lista para entregar'],                             color: '#00685f' }
];

/** Datos que la orden necesita para pasar a ese estado, iguales a los que pide el formulario. */
export function faltantesPara(orden: WorkOrder, destino: Estado): string[] {
  const falta: string[] = [];
  if (!orden.tecnicoId) falta.push('el técnico asignado');
  if (!orden.fechaEntrega) falta.push('la fecha estimada de entrega');
  if (destino === 'Presupuestada') {
    if (!orden.descripcionPresupuesto?.trim()) falta.push('el detalle a presupuestar');
    if (orden.costoEstimado == null) falta.push('el valor del presupuesto');
    if ((orden.soloPresupuesto ?? true) && !orden.diasPresupuesto) falta.push('los días de vigencia');
  }
  if (destino === 'Lista para entregar' && !orden.garantia?.trim()) falta.push('el período de garantía');
  return falta;
}
