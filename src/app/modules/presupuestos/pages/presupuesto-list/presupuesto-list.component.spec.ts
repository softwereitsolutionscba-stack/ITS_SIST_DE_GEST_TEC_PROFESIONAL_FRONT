import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';

import { Presupuesto } from '../../presupuesto.model';
import { PresupuestosService } from '../../presupuestos.service';
import { WorkOrderService } from '../../../work-order/work-order.service';
import { PresupuestoListComponent } from './presupuesto-list.component';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';

describe('PresupuestoListComponent - buscador', () => {
  let component: PresupuestoListComponent;
  let fixture: ComponentFixture<PresupuestoListComponent>;
  let primero: Presupuesto;
  let segundo: Presupuesto;

  const base = (datos: Partial<Presupuesto>): Omit<Presupuesto, 'id' | 'nro'> => ({
    fecha: '27/11/2026',
    nombre: 'Ana',
    apellido: 'Torres',
    telefono: '3511111111',
    tipo: 'Reparación',
    consumidorFinal: false,
    detalle: 'Reparación de pantalla',
    sinCosto: false,
    costo: 20000,
    dias: 30,
    fechaEntrega: '',
    politica: 'descontar',
    estado: 'Pendiente',
    ...datos
  });

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [PresupuestoListComponent],
      imports: [FechaPipe, FormsModule, RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    const service = TestBed.inject(PresupuestosService);
    primero = await service.save(base({
      clienteId: 5,
      dni: '30111222',
      email: 'ana@example.com',
      ordenNro: 12
    }));
    segundo = await service.save(base({
      nombre: 'Lucas',
      apellido: 'Pérez',
      telefono: '3544444444',
      clienteId: 9,
      dni: '40999888'
    }));

    fixture = TestBed.createComponent(PresupuestoListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('muestra todos los presupuestos creados ordenados por número', () => {
    expect(component.filtrados.length).toBe(2);
    expect(component.filtrados[0].nro).toBe(segundo.nro);
    expect(component.filtrados[1].nro).toBe(primero.nro);
  });

  it('busca por número de presupuesto', () => {
    component.busqueda = String(primero.nro);
    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);

    component.busqueda = `#${segundo.nro}`;
    expect(component.filtrados.map(p => p.id)).toEqual([segundo.id]);
  });

  it('busca por nombre del cliente sin importar mayúsculas ni acentos', () => {
    component.busqueda = 'PEREZ';
    expect(component.filtrados.map(p => p.id)).toEqual([segundo.id]);

    component.busqueda = 'ana torres';
    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);
  });

  it('busca por número de cliente', () => {
    component.busqueda = 'cliente #5';
    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);

    component.busqueda = 'Cliente 9';
    expect(component.filtrados.map(p => p.id)).toEqual([segundo.id]);
  });

  it('busca por teléfono, DNI o email del cliente', () => {
    component.busqueda = '351-111-1111';
    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);

    component.busqueda = '40999888';
    expect(component.filtrados.map(p => p.id)).toEqual([segundo.id]);

    component.busqueda = 'ana@example.com';
    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);
  });

  it('busca por número de orden vinculada', () => {
    component.busqueda = 'orden 12';
    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);
  });

  it('no muestra resultados cuando no hay coincidencias', () => {
    component.busqueda = 'no existe';
    expect(component.filtrados.length).toBe(0);
  });

  it('filtra solo los equipos a ensamblar cuando llega desde el inicio', async () => {
    const service = TestBed.inject(PresupuestosService);
    await service.update(primero.id, { estado: 'Aceptado', estadoEnsamblaje: 'Pendiente' });
    component.cargar();

    component.soloEnsamblaje = true;

    expect(component.filtrados.map(p => p.id)).toEqual([primero.id]);
  });

  it('avanza el estado de ensamblaje del presupuesto desde el listado', async () => {
    const service = TestBed.inject(PresupuestosService);
    await service.update(primero.id, { estado: 'Aceptado' });
    component.cargar();
    const presupuesto = component.presupuestos.find(p => p.id === primero.id)!;

    expect(component.accionEnsamblaje(presupuesto)).toBe('Mover a ensamblar');
    spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    await component.moverAEnsamblar(presupuesto);

    expect(service.getById(primero.id)?.estadoEnsamblaje).toBe('Pendiente');
    const actualizado = component.presupuestos.find(p => p.id === primero.id)!;
    expect(component.accionEnsamblaje(actualizado)).toBe('Iniciar ensamblaje');
  });

  it('mueve un presupuesto a confirmar desde el desplegable del listado', async () => {
    const service = TestBed.inject(PresupuestosService);
    spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    const presupuesto = component.presupuestos.find(p => p.id === primero.id)!;

    expect(component.opcionesMovimiento(presupuesto).map(op => op.valor)).toContain('confirmar');
    await component.moverA(presupuesto, 'confirmar');

    expect(service.getById(primero.id)?.estado).toBe('Presupuesto a confirmar');
    expect(component.mensaje).toContain('Presupuesto a confirmar');
  });

  it('mueve una venta de equipo a ensamblar desde el listado', async () => {
    const service = TestBed.inject(PresupuestosService);
    await service.update(segundo.id, { tipo: 'Venta de equipo nuevo', estado: 'Aceptado' });
    component.cargar();
    spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    const presupuesto = component.presupuestos.find(p => p.id === segundo.id)!;

    expect(component.esVentaEquipo(presupuesto)).toBeTrue();
    expect(component.opcionesMovimiento(presupuesto).map(op => op.valor)).toContain('ensamblar');
    await component.moverA(presupuesto, 'ensamblar');

    expect(service.getById(segundo.id)?.estado).toBe('Aceptado');
    expect(service.getById(segundo.id)?.estadoEnsamblaje).toBe('Pendiente');
  });

  it('mueve una reparación aceptada a equipos a reparar creando su orden', async () => {
    const service = TestBed.inject(PresupuestosService);
    const ordenes = TestBed.inject(WorkOrderService);
    spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    const presupuesto = component.presupuestos.find(p => p.id === primero.id)!;
    const cantidad = ordenes.getAll().length;

    expect(component.esReparacion(presupuesto)).toBeTrue();
    expect(component.opcionesMovimiento(presupuesto).map(op => op.valor)).toContain('reparar');
    await component.moverA(presupuesto, 'reparar');

    expect(service.getById(primero.id)?.estado).toBe('Aceptado');
    expect(service.getById(primero.id)?.ordenReparacionNro).toBeTruthy();
    expect(ordenes.getAll().length).toBe(cantidad + 1);
  });

  it('muestra «Sin importe» cuando el presupuesto no tiene valor', () => {
    const presupuesto = component.presupuestos[0];
    expect(component.valor({ ...presupuesto, sinCosto: false, costo: null })).toBe('Sin importe');
    expect(component.valor({ ...presupuesto, sinCosto: false, costo: 25000 })).toBe('$ 25.000');
    expect(component.valor({ ...presupuesto, sinCosto: true, costo: null })).toBe('Sin costo');
  });
});
