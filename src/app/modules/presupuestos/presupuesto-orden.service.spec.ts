import { TestBed } from '@angular/core/testing';

import { WorkOrderService } from '../work-order/work-order.service';
import { Presupuesto } from './presupuesto.model';
import { PresupuestoOrdenService } from './presupuesto-orden.service';
import { PresupuestosService } from './presupuestos.service';

describe('PresupuestoOrdenService', () => {
  let service: PresupuestoOrdenService;
  let presupuestos: PresupuestosService;
  let ordenes: WorkOrderService;

  const base: Presupuesto = {
    id: 1,
    nro: 10,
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
    estado: 'Aceptado'
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(PresupuestoOrdenService);
    presupuestos = TestBed.inject(PresupuestosService);
    ordenes = TestBed.inject(WorkOrderService);
  });

  afterEach(() => localStorage.clear());

  it('convierte un presupuesto aceptado en orden directa con los campos obligatorios', async () => {
    const presupuesto = await presupuestos.save(base);

    const orden = await service.convertir(presupuesto);

    expect(orden).toBeDefined();
    expect(orden!.estado).toBe('En Reparación Interna');
    expect(orden!.soloPresupuesto).toBeFalse();
    expect(orden!.nombre).toBe('Ana Torres');
    expect(orden!.tipoEquipo).toBe('Reparación de pantalla');
    expect(orden!.falla).toBe('Reparación de pantalla');
    expect(orden!.costoEstimado).toBe(20000);
    expect(orden!.sena).toBe(0);
    expect(orden!.fechaEntrega).toBeTruthy();

    const guardado = presupuestos.getById(presupuesto.id)!;
    expect(guardado.ordenReparacionId).toBe(orden!.id);
    expect(guardado.ordenReparacionNro).toBe(orden!.nro);
    expect(guardado.historial?.some(h => h.evento === 'Convertido a orden directa')).toBeTrue();
  });

  it('no marca accesorios en la orden si el presupuesto no los muestra', async () => {
    const presupuesto = await presupuestos.save({
      ...base,
      especificaciones: { materiales: 'Cargador', materialesVisibles: false }
    });

    const orden = await service.convertir(presupuesto);

    expect(orden!.accesoriosHabilitados).toBeFalse();
    expect(orden!.accesorios).toBe('');
  });

  it('no convierte un presupuesto pendiente', async () => {
    expect(await service.convertir({ ...base, id: 99, estado: 'Pendiente' })).toBeUndefined();
    expect(ordenes.getAll().length).toBe(0);
  });

  it('no genera una segunda orden si ya estaba convertido', async () => {
    const presupuesto = await presupuestos.save(base);
    await service.convertir(presupuesto);
    const cantidad = ordenes.getAll().length;

    await service.convertir(presupuestos.getById(presupuesto.id)!);

    expect(ordenes.getAll().length).toBe(cantidad);
  });
});
