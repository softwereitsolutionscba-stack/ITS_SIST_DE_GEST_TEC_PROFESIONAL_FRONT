import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { AuthService } from '../../../../core/services/auth.service';
import { AvisosService } from '../../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { TecnicosService } from '../../../tecnicos/tecnicos.service';
import { NewWorkOrderModule } from '../../work-order.module';
import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { WorkOrderListComponent } from './work-order-list.component';

describe('WorkOrderListComponent', () => {
  let servicio: WorkOrderService;
  let interno: number, externo: number;

  const nueva = (datos: Partial<WorkOrder>) => servicio.save({
    estado: 'Aceptada', fecha: '20/12/2026', fechaEntrega: '2026-12-31', nombre: 'Ana', telefono: '1', tipoEquipo: 'Celular', marca: 'Samsung', falla: 'x', ...datos
  });
  const crear = () => {
    const f = TestBed.createComponent(WorkOrderListComponent);
    f.detectChanges();
    return f;
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [NewWorkOrderModule, RouterTestingModule] }).compileComponents();
    TestBed.inject(AuthService).setSession('Laura', 'Administrador', 1);
    servicio = TestBed.inject(WorkOrderService);
    const tecnicos = TestBed.inject(TecnicosService);
    interno = (await tecnicos.create({ nombre: 'Interno', tipo: 'interno', activo: true } as any)).id;
    externo = (await tecnicos.create({ nombre: 'Externo', tipo: 'externo', activo: true } as any)).id;
  });
  afterEach(() => localStorage.clear());

  it('filtra por técnico y por fecha de ingreso', async () => {
    await nueva({ tecnicoId: interno, fecha: '5/12/2026' });
    await nueva({ tecnicoId: externo, fecha: '20/12/2026' });
    await nueva({ fecha: '21/12/2026' });
    const c = crear().componentInstance;
    c.filtroTecnico = interno;
    expect(c.filas.map(o => o.nro)).toEqual([1]);
    c.filtroTecnico = 0;
    expect(c.filas.map(o => o.nro)).toEqual([3]);
    c.limpiarTodo();
    c.filtroDesde = '2026-12-06';
    c.filtroHasta = '2026-12-20';
    expect(c.filas.map(o => o.nro)).toEqual([2]);
    expect(c.hayFiltros).toBeTrue();
  });

  it('muestra las más nuevas primero y de a 25', async () => {
    for (let i = 0; i < 27; i++) await nueva({});
    const f = crear();
    expect(f.nativeElement.querySelectorAll('tbody tr').length).toBe(25);
    expect(f.nativeElement.querySelector('.cell-nro').textContent).toBe('#27');
  });

  it('invita a cargar la primera orden solo a quien puede hacerlo', () => {
    expect(crear().nativeElement.querySelector('app-vacio').textContent).toContain('Cargar la primera');
    TestBed.inject(AuthService).setSession('Beto', 'Técnico Externo', 2, 99);
    expect(crear().nativeElement.querySelector('app-vacio button')).toBeNull();
  });

  it('el tablero pasa a reparación interna o externa según el técnico y deja el historial', async () => {
    const a = await nueva({ tecnicoId: interno }), b = await nueva({ tecnicoId: externo });
    const c = crear().componentInstance;
    await c.moverEnTablero({ orden: a, columna: 3 });
    await c.moverEnTablero({ orden: b, columna: 3 });
    expect(servicio.getById(a.id)!.estado).toBe('En Reparación Interna');
    expect(servicio.getById(b.id)!.estado).toBe('En Reparación Externa');
    expect(servicio.getById(b.id)!.datosTercerizado?.tercerizadorId).toBe(externo);
    expect(servicio.getById(a.id)!.historial).toEqual([jasmine.objectContaining({ usuario: 'Laura', de: 'Aceptada', a: 'En Reparación Interna' })]);
  });

  it('el tablero no saltea pasos', async () => {
    const o = await nueva({ tecnicoId: interno });
    const aviso = spyOn(TestBed.inject(AvisosService), 'mostrar');
    await crear().componentInstance.moverEnTablero({ orden: o, columna: 4 });
    expect(servicio.getById(o.id)!.estado).toBe('Aceptada');
    expect(aviso.calls.mostRecent().args[1]).toContain('El paso que sigue es «En Reparación Interna»');
  });

  it('si faltan datos los nombra y ofrece abrir la orden', async () => {
    const o = await nueva({ tecnicoId: interno, estado: 'En Reparación Interna' });
    const preguntar = spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    const ir = spyOn(TestBed.inject(Router), 'navigate');
    await crear().componentInstance.moverEnTablero({ orden: o, columna: 4 });
    expect(preguntar.calls.mostRecent().args[0].detalle).toBe('Falta cargar el período de garantía.');
    expect(ir).toHaveBeenCalledWith(['/ordenes', o.id, 'editar']);
    expect(servicio.getById(o.id)!.estado).toBe('En Reparación Interna');
  });

  it('dibuja las cinco columnas y no deja mover a Recepción', async () => {
    await nueva({ tecnicoId: interno });
    let f = crear();
    f.componentInstance.verTablero(true);
    f = crear();
    expect(f.nativeElement.querySelectorAll('.tb-col').length).toBe(5);
    expect(f.nativeElement.querySelector('.tb-pasar').textContent).toContain('Pasar a En reparación');
    TestBed.inject(AuthService).setSession('Rita', 'Recepcionista', 3);
    expect(crear().nativeElement.querySelector('.tb-pasar')).toBeNull();
  });
});
