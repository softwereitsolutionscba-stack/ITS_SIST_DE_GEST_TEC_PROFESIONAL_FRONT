import { WorkOrder } from '../../../modules/work-order/work-order.service';
import { agrupar, calcularReporte } from './reportes.utils';

const orden = (datos: Partial<WorkOrder>): WorkOrder => ({
  id: 1, nro: 1, estado: 'Ingresada', fecha: '1/12/2026', nombre: 'Ana', telefono: '', tipoEquipo: 'Celular', marca: 'Samsung', falla: '', ...datos
});
const pasos = (...lista: [string, string][]) => lista.map(([fecha, a]) => ({ fecha, a, de: null, usuario: 'x' }));

describe('Reportes', () => {
  const calcular = (ordenes: WorkOrder[], presupuestos: any[] = [], desde = '2026-12-01', hasta = '2026-12-31') =>
    calcularReporte(ordenes, presupuestos, id => `Técnico ${id}`, desde, hasta);

  it('promedia los días desde el ingreso hasta que quedó lista y agrupa por técnico', () => {
    const r = calcular([
      orden({ id: 1, tecnicoId: 1, estado: 'Entregada', historial: pasos(['2026-12-04T15:00:00Z', 'Lista para entregar']) }),
      orden({ id: 2, tecnicoId: 1, estado: 'Lista para entregar', historial: pasos(['2026-12-08T15:00:00Z', 'Lista para entregar']) }),
      orden({ id: 3, tecnicoId: 2 })
    ]);
    expect([r.ingresadas, r.terminadas, r.diasPromedio]).toEqual([3, 2, 5]);
    expect(r.porTecnico).toEqual([{ nombre: 'Técnico 1', valor: 2 }]);
  });

  it('usa el día de Argentina: lo terminado a las 22 h del 31 es de ese mes', () => {
    const o = orden({ fecha: '30/12/2026', historial: pasos(['2027-01-01T01:00:00Z', 'Lista para entregar']) });
    expect(calcular([o]).terminadas).toBe(1);
    expect(calcular([o], [], '2027-01-01', '2027-01-31').terminadas).toBe(0);
  });

  it('cuenta cada presupuesto una sola vez, venga de la orden o de la pantalla Presupuestos', () => {
    const aceptada = pasos(['2026-12-02T12:00:00Z', 'Presupuestada'], ['2026-12-03T12:00:00Z', 'Aceptada']);
    const r = calcular(
      [orden({ id: 1, historial: aceptada }), orden({ id: 2, historial: aceptada.slice(0, 1) }), orden({ id: 3, historial: aceptada })],
      [{ fecha: '3/12/2026', estado: 'Aceptado', ordenReparacionId: 3 }, { fecha: '3/12/2026', estado: 'Rechazado' }, { fecha: '3/12/2026', estado: 'Aceptado', ordenId: 1 }]);
    expect([r.aceptados, r.presupuestados]).toEqual([2, 4]);
  });

  it('suma lo cobrado del período por medio de pago', () => {
    const r = calcular([orden({ sena: 5000, pagos: [
      { id: 'a', fecha: '2026-12-26', importe: 20000, medio: 'Transferencia', usuario: 'x' },
      { id: 'b', fecha: '2027-01-02', importe: 9000, medio: 'Efectivo', usuario: 'x' }] })]);
    expect(r.cobrado).toBe(25000);
    expect(r.porMedio.map(b => b.nombre)).toEqual(['Transferencia', 'Seña al ingresar']);
  });

  it('junta nombres escritos distinto y el resto en «Otros»', () => {
    expect(agrupar([{ nombre: 'SAMSUNG', valor: 1 }, { nombre: 'samsung ', valor: 1 }])).toEqual([{ nombre: 'SAMSUNG', valor: 2 }]);
    const muchas = agrupar(Array.from({ length: 12 }, (_, i) => ({ nombre: `M${i}`, valor: 12 - i })));
    expect(muchas.length).toBe(8);
    expect(muchas[7]).toEqual({ nombre: 'Otros (5)', valor: 15 });
  });
});
