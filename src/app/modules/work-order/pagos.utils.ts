import { fechaISO } from '../../core/utils/fechas.utils';
import type { WorkOrder } from './work-order.service';

/** Los mismos que acepta el servidor. */
export const MEDIOS_PAGO = ['Efectivo', 'Transferencia', 'Tarjeta de débito', 'Tarjeta de crédito', 'Mercado Pago', 'Otro'] as const;

/** Antes de esta fecha no se podían registrar pagos: lo entregado hasta entonces no se cuenta como deuda. */
const PAGOS_DESDE = '2026-12-29';

const ESTADOS_POR_COBRAR: WorkOrder['estado'][] = [
  'Aceptada', 'En Reparación Interna', 'En Reparación Externa', 'Lista para entregar', 'Entregada'
];

const redondear = (n: number) => Math.round(n * 100) / 100;

export function totalPagado(orden?: Pick<WorkOrder, 'pagos'> | null): number {
  return redondear((orden?.pagos ?? []).reduce((suma, p) => suma + p.importe, 0));
}

/** Lo que falta cobrar: ya descuenta la seña, el presupuesto (si corresponde) y los pagos. */
export function saldoOrden(orden: WorkOrder): number {
  const base = orden.costoFinal != null
    ? orden.costoFinal - (orden.sena ?? 0) - (orden.presupuestoDescontado ?? 0)
    : (orden.saldoPagar ?? 0);
  return Math.max(0, redondear(base - totalPagado(orden)));
}

export interface Cobro { fecha: string; importe: number; medio: string; }

/** Todo lo cobrado. La seña cuenta el día en que ingresó el equipo. */
export function cobrosDe(ordenes: WorkOrder[]): Cobro[] {
  return ordenes.flatMap(o => [
    ...(o.sena ? [{ fecha: fechaISO(o.fecha), importe: o.sena, medio: 'Seña al ingresar' }] : []),
    ...(o.pagos ?? []).map(p => ({ fecha: fechaISO(p.fecha), importe: p.importe, medio: p.medio }))
  ]);
}

/** Suma lo cobrado entre dos fechas AAAA-MM-DD, incluidas las dos. */
export function cobradoEntre(ordenes: WorkOrder[], desde: string, hasta: string): number {
  return redondear(cobrosDe(ordenes).filter(c => c.fecha >= desde && c.fecha <= hasta).reduce((s, c) => s + c.importe, 0));
}

/** Saldo de los trabajos aceptados que todavía no se terminaron de cobrar. */
export function pendienteDeCobro(ordenes: WorkOrder[]): number {
  return redondear(ordenes
    .filter(o => ESTADOS_POR_COBRAR.includes(o.estado))
    .filter(o => o.estado !== 'Entregada' || !!o.pagos?.length || fechaISO(o.fechaRetiro) >= PAGOS_DESDE)
    .reduce((s, o) => s + saldoOrden(o), 0));
}
