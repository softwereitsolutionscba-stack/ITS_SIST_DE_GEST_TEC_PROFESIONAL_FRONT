import { cobradoEntre, pendienteDeCobro, saldoOrden } from './pagos.utils';
import { WorkOrder } from './work-order.service';

const orden = (datos: Partial<WorkOrder>): WorkOrder => ({
  id: 1, nro: 1, estado: 'Aceptada', fecha: '26/12/2026', nombre: 'Ana', telefono: '', tipoEquipo: 'Celular', marca: 'Samsung', falla: '', ...datos
});
const pago = (importe: number, fecha = '2026-12-26') => ({ id: String(importe), fecha, importe, medio: 'Efectivo', usuario: 'x' });

describe('Pagos de una orden', () => {
  it('descuenta los pagos del saldo guardado, que ya tiene restada la seña', () => {
    expect(saldoOrden(orden({ saldoPagar: 50000, sena: 10000, pagos: [pago(20000)] }))).toBe(30000);
  });

  it('con costo final parte de ese importe y nunca queda negativo', () => {
    const datos = { costoFinal: 80000, sena: 10000, presupuestoDescontado: 5000, saldoPagar: 1 };
    expect(saldoOrden(orden({ ...datos, pagos: [pago(20000), pago(5000)] }))).toBe(40000);
    expect(saldoOrden(orden({ ...datos, pagos: [pago(90000)] }))).toBe(0);
  });

  it('lo cobrado suma señas y pagos según su fecha', () => {
    const lista = [orden({ sena: 1000, pagos: [pago(200, '2026-12-27')] })];
    expect(cobradoEntre(lista, '2026-12-26', '2026-12-26')).toBe(1000);
    expect(cobradoEntre(lista, '2026-12-01', '2026-12-31')).toBe(1200);
  });

  it('lo pendiente cuenta trabajos aceptados, no lo que solo se presupuestó ni lo entregado antes de existir los pagos', () => {
    expect(pendienteDeCobro([
      orden({ saldoPagar: 100 }),
      orden({ saldoPagar: 1000, estado: 'Presupuestada' }),
      orden({ saldoPagar: 10000, estado: 'Entregada', fechaRetiro: '2026-11-10' }),
      orden({ saldoPagar: 5, estado: 'Entregada', fechaRetiro: '2026-12-30' })
    ])).toBe(105);
  });
});
