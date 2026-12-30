import { TestBed } from '@angular/core/testing';

import { AvisosService } from '../../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { PagosOrdenComponent } from './pagos-orden.component';

describe('PagosOrdenComponent', () => {
  let orden: WorkOrder;
  const crear = () => {
    const f = TestBed.createComponent(PagosOrdenComponent);
    f.componentRef.setInput('orden', orden);
    f.componentRef.setInput('aCobrar', 50000);
    f.componentInstance.cambio.subscribe(o => { orden = o; f.componentRef.setInput('orden', o); });
    f.detectChanges();
    return f;
  };

  beforeEach(async () => {
    localStorage.clear();
    orden = await TestBed.inject(WorkOrderService).save({
      estado: 'Aceptada', fecha: '1/12/2026', nombre: 'Ana', telefono: '1', tipoEquipo: 'PC', marca: 'x', falla: 'x' });
  });
  afterEach(() => localStorage.clear());

  it('registra varios pagos y recalcula lo que falta', async () => {
    const f = crear(), c = f.componentInstance;
    c.abrir();
    expect(c.texto()).toBe('50.000');
    c.texto.set('20.000'); c.medio = 'Transferencia'; c.fecha = '2026-12-26';
    await c.guardar();
    expect(c.saldo).toBe(30000);
    c.abrir();
    await c.guardar();
    f.detectChanges();
    expect(c.saldo).toBe(0);
    expect(f.nativeElement.textContent).toContain('Transferencia');
    expect(orden.pagos!.length).toBe(2);
  });

  it('no registra importes vacíos ni fechas futuras, y pregunta si se pasa del saldo', async () => {
    const c = crear().componentInstance;
    const aviso = spyOn(TestBed.inject(AvisosService), 'mostrar');
    const preguntar = spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(false);
    c.abrir(); c.texto.set(''); await c.guardar();
    c.texto.set('100'); c.fecha = '2999-01-01'; await c.guardar();
    expect(aviso).toHaveBeenCalledTimes(2);
    c.fecha = c.hoy; c.texto.set('60.000'); await c.guardar();
    expect(preguntar).toHaveBeenCalled();
    expect(orden.pagos).toBeUndefined();
  });

  it('elimina un pago con confirmación', async () => {
    const c = crear().componentInstance;
    c.abrir(); await c.guardar();
    spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    await c.quitar(orden.pagos![0]);
    expect(orden.pagos).toEqual([]);
  });
});
