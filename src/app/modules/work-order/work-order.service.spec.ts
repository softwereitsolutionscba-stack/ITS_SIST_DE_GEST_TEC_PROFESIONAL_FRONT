import { TestBed } from '@angular/core/testing';

import { WorkOrder, WorkOrderService } from './work-order.service';

describe('WorkOrderService', () => {
  let service: WorkOrderService;

  const datosBase = (): Omit<WorkOrder, 'id' | 'nro'> => ({
    estado: 'Ingresada',
    fecha: '26/11/2026',
    nombre: 'Cliente Prueba',
    telefono: '3510000000',
    tipoEquipo: 'Celular',
    marca: 'Marca Prueba',
    falla: 'No enciende'
  });

  beforeEach(() => {
    localStorage.removeItem('work_orders');
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorkOrderService);
  });

  afterEach(() => localStorage.removeItem('work_orders'));

  it('guarda una orden con número correlativo', async () => {
    const primera = await service.save(datosBase());
    const segunda = await service.save(datosBase());

    expect(primera.nro).toBe(1);
    expect(segunda.nro).toBe(2);
    expect(service.getAll().length).toBe(2);
  });

  it('actualiza una orden sin duplicarla ni cambiar número, fecha o historial', async () => {
    const orden = await service.save(datosBase());
    const historial = [{ fecha: '2026-11-26T00:00:00.000Z', usuario: 'Admin', de: null, a: 'Ingresada' }];
    await service.update(orden.id, { historial });

    const actualizada = await service.update(orden.id, { observaciones: 'Revisada' });

    expect(service.getAll().length).toBe(1);
    expect(actualizada.id).toBe(orden.id);
    expect(actualizada.nro).toBe(orden.nro);
    expect(actualizada.fecha).toBe(orden.fecha);
    expect(actualizada.historial).toEqual(historial);
    expect(actualizada.observaciones).toBe('Revisada');
  });

  it('guarda explícitamente el estado sin contraseña y borra un valor anterior', async () => {
    const orden = await service.save({
      ...datosBase(),
      tipoBloqueo: 'Contraseña',
      tieneContrasena: true,
      pin: 'clave-anterior'
    });

    const actualizada = await service.update(orden.id, { tieneContrasena: false, pin: undefined });

    expect(actualizada.tieneContrasena).toBeFalse();
    expect(actualizada.pin).toBeUndefined();
  });

  it('conserva el valor cuando la orden tiene contraseña', async () => {
    const orden = await service.save({
      ...datosBase(),
      tipoBloqueo: 'Contraseña',
      tieneContrasena: true,
      pin: '1234'
    });

    expect(service.getById(orden.id)?.pin).toBe('1234');
  });
});
