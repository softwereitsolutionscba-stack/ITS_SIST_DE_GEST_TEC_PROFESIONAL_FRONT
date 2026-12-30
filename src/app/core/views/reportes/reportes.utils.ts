import { Presupuesto } from '../../../modules/presupuestos/presupuesto.model';
import { cobrosDe } from '../../../modules/work-order/pagos.utils';
import { WorkOrder } from '../../../modules/work-order/work-order.service';
import { diaArgentina, diasEntre, fechaISO } from '../../utils/fechas.utils';

export interface Barra { nombre: string; valor: number; }

export interface Reporte {
  ingresadas: number;
  terminadas: number;
  /** null cuando no se terminó ninguna reparación en el período. */
  diasPromedio: number | null;
  presupuestados: number;
  aceptados: number;
  cobrado: number;
  porTecnico: Barra[];
  porTipo: Barra[];
  porMarca: Barra[];
  porMedio: Barra[];
}

/** Día (AAAA-MM-DD) en que la orden pasó por primera vez a ese estado. */
function llegoA(orden: WorkOrder, estado: WorkOrder['estado']): string {
  const paso = orden.historial?.find(h => h.a === estado);
  return paso ? diaArgentina(paso.fecha) : '';
}

/** Cuándo quedó reparado el equipo. Las órdenes viejas sin historial usan la fecha de retiro. */
function terminadaEl(orden: WorkOrder): string {
  return llegoA(orden, 'Lista para entregar') || (orden.estado === 'Entregada' ? fechaISO(orden.fechaRetiro) : '');
}

/** Suma por nombre sin distinguir mayúsculas, de mayor a menor; lo que excede `max` va a «Otros». */
export function agrupar(filas: { nombre?: string; valor: number }[], max = 8): Barra[] {
  const grupos = new Map<string, Barra>();
  for (const { nombre, valor } of filas) {
    const texto = nombre?.trim() || 'Sin dato';
    const clave = texto.toLocaleLowerCase('es');
    const grupo = grupos.get(clave) ?? { nombre: texto, valor: 0 };
    grupo.valor += valor;
    grupos.set(clave, grupo);
  }
  const orden = [...grupos.values()].sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, 'es'));
  if (orden.length <= max) return orden;
  const resto = orden.slice(max - 1);
  return [...orden.slice(0, max - 1), { nombre: `Otros (${resto.length})`, valor: resto.reduce((s, b) => s + b.valor, 0) }];
}

/** Calcula el reporte entre dos fechas AAAA-MM-DD, incluidas las dos. Vacías no limitan. */
export function calcularReporte(
  ordenes: WorkOrder[], presupuestos: Presupuesto[], nombreTecnico: (id?: number) => string, desde: string, hasta: string
): Reporte {
  const enPeriodo = (dia: string) => !!dia && (!desde || dia >= desde) && (!hasta || dia <= hasta);

  const ingresadas = ordenes.filter(o => enPeriodo(fechaISO(o.fecha)));
  const terminadas = ordenes.filter(o => enPeriodo(terminadaEl(o)));
  const dias = terminadas.filter(o => fechaISO(o.fecha)).map(o => diasEntre(fechaISO(o.fecha), terminadaEl(o)));

  // Presupuestos hechos en la propia orden, más los de la pantalla Presupuestos que no salieron de una orden.
  const deUnPresupuesto = new Set(presupuestos.map(p => p.ordenReparacionId));
  const enOrdenes = ordenes.filter(o => !deUnPresupuesto.has(o.id) && enPeriodo(llegoA(o, 'Presupuestada')));
  const sueltos = presupuestos.filter(p => p.ordenId == null && enPeriodo(fechaISO(p.fecha)));
  const cobros = cobrosDe(ordenes).filter(c => enPeriodo(c.fecha));

  return {
    ingresadas: ingresadas.length,
    terminadas: terminadas.length,
    diasPromedio: dias.length ? Math.round(dias.reduce((s, d) => s + d, 0) / dias.length * 10) / 10 : null,
    presupuestados: enOrdenes.length + sueltos.length,
    aceptados: enOrdenes.filter(o => llegoA(o, 'Aceptada')).length + sueltos.filter(p => p.estado === 'Aceptado').length,
    cobrado: Math.round(cobros.reduce((s, c) => s + c.importe, 0) * 100) / 100,
    porTecnico: agrupar(terminadas.map(o => ({ nombre: o.tecnicoId ? nombreTecnico(o.tecnicoId) : 'Sin técnico', valor: 1 }))),
    porTipo: agrupar(ingresadas.map(o => ({ nombre: o.tipoEquipo, valor: 1 }))),
    porMarca: agrupar(ingresadas.map(o => ({ nombre: o.marca, valor: 1 }))),
    porMedio: agrupar(cobros.map(c => ({ nombre: c.medio, valor: c.importe }))),
  };
}
