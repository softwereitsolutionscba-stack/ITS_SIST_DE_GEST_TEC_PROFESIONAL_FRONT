import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { WorkOrder, WorkOrderService } from '../../../modules/work-order/work-order.service';
import { DashboardComponent } from './dashboard.component';
import { FechaPipe } from '../../../core/utils/fecha.pipe';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [DashboardComponent],
      imports: [FechaPipe, RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
    localStorage.clear();
  });

  it('mantiene el resumen del taller, la fecha y muestra la hora en vivo', () => {
    fixture.detectChanges();
    component.horaActual.set(new Date(2026, 10, 29, 10, 5, 3));
    fixture.detectChanges();

    const vista = fixture.nativeElement as HTMLElement;
    expect(vista.querySelector('.page-subtitle')?.textContent).toContain('Resumen general del taller');
    expect(vista.querySelector('.page-header > div:first-child .page-saludo__texto')?.textContent).toBe('Buen día');
    expect(vista.querySelector('.page-empresa__nombre')?.textContent).toBe('itSolutionsSoftware');
    expect(vista.querySelector('.page-date')?.textContent).toContain('2026');
    expect(vista.querySelector('.page-hora')?.textContent).toBe('10:05:03');
  });

  it('muestra la fecha y la hora en un tamaño más legible', () => {
    fixture.detectChanges();

    const vista = fixture.nativeElement as HTMLElement;
    const fecha = vista.querySelector('.page-date') as HTMLElement;
    const hora = vista.querySelector('.page-hora') as HTMLElement;

    expect(getComputedStyle(fecha).fontSize).toBe('18px');
    expect(getComputedStyle(hora).fontSize).toBe('28px');
  });

  it('cambia el saludo según la hora del día', () => {
    fixture.detectChanges();

    component.horaActual.set(new Date(2026, 10, 29, 15, 0, 0));
    fixture.detectChanges();
    expect(component.saludoEmpresa).toBe('Buenas tardes');

    component.horaActual.set(new Date(2026, 10, 29, 22, 0, 0));
    fixture.detectChanges();
    expect(component.saludoEmpresa).toBe('Buenas noches');
  });

  it('muestra el saludo sin nombre cuando la empresa no está configurada', () => {
    fixture.detectChanges();
    component.horaActual.set(new Date(2026, 10, 29, 9, 0, 0));
    fixture.detectChanges();

    expect(component.saludoEmpresa).toBe('Buen día');
    expect(fixture.nativeElement.querySelector('.page-hora')).toBeTruthy();
  });

  it('muestra en «Últimas órdenes» el número real y la fecha como día/mes/año', async () => {
    const ordenes = TestBed.inject(WorkOrderService);
    const orden = await ordenes.save({
      estado: 'Ingresada', fecha: '2026-12-05', nombre: 'Ana Torres', telefono: '351', tipoEquipo: 'Notebook', marca: 'Acer', falla: 'No enciende'
    });
    await ordenes.update(orden.id, { nro: 154 } as Partial<WorkOrder>);
    fixture.detectChanges();

    const fila = fixture.nativeElement.querySelector('.orders-table tbody tr') as HTMLElement;
    expect(fila.querySelector('.cell-id')?.textContent).toBe('#154');
    expect(fila.querySelector('.cell-date')?.textContent).toBe('05/12/2026');
  });

  it('«Últimas órdenes» va de la más nueva a la más vieja aunque los id no estén en orden', () => {
    const base = { estado: 'Ingresada', fecha: '1/12/2026', nombre: 'Ana', telefono: '1', tipoEquipo: 'PC', marca: 'x', falla: 'x' };
    spyOn(TestBed.inject(WorkOrderService), 'getAll').and.returnValue(
      [{ ...base, id: 900, nro: 1 }, { ...base, id: 5, nro: 3 }, { ...base, id: 400, nro: 2 }] as WorkOrder[]);
    fixture.detectChanges();
    expect(component.recentOrders.map(o => o.nro)).toEqual([3, 2, 1]);
  });

  it('muestra los ingresos solo con permiso de Reportes', () => {
    const permiso = spyOn(TestBed.inject(AuthService), 'tienePermiso').and.returnValue(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.ingresos')).toBeNull();

    permiso.and.returnValue(true);
    const otra = TestBed.createComponent(DashboardComponent);
    otra.detectChanges();
    expect(otra.nativeElement.querySelector('.ingresos').textContent).toContain('Pendiente de cobro');
    otra.destroy();
  });

  it('abre la orden al tocarla en «Últimas órdenes»', async () => {
    const orden = await TestBed.inject(WorkOrderService).save({
      estado: 'Ingresada', fecha: '1/12/2026', nombre: 'Ana', telefono: '1', tipoEquipo: 'PC', marca: 'x', falla: 'x' });
    const ir = spyOn(TestBed.inject(Router), 'navigate');
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.fila-orden').click();
    expect(ir).toHaveBeenCalledWith(['/ordenes', orden.id, 'editar']);
  });
});
