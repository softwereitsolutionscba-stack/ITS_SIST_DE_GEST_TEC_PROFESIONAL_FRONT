import { TestBed } from '@angular/core/testing';
import { PresupuestosService } from './presupuestos.service';

describe('PresupuestosService', () => {
  let service: PresupuestosService;

  const datos = {
    fecha: '26/11/2026',
    nombre: 'Ana',
    apellido: 'Torres',
    telefono: '3510000000',
    tipo: 'Reparación' as const,
    consumidorFinal: false,
    detalle: 'Cambio de pantalla',
    sinCosto: false,
    costo: 4999.5,
    dias: 30,
    fechaEntrega: '26/12/2026',
    politica: 'descontar' as const,
    estado: 'Pendiente' as const
  };

  beforeEach(() => {
    localStorage.removeItem('st_presupuestos');
    TestBed.configureTestingModule({});
    service = TestBed.inject(PresupuestosService);
  });

  afterEach(() => localStorage.removeItem('st_presupuestos'));

  it('numera los presupuestos desde 1', async () => {
    expect(service.getNextNumber()).toBe(1);
    expect((await service.save(datos)).nro).toBe(1);
    expect(service.getNextNumber()).toBe(2);
  });

  it('guarda, actualiza y elimina presupuestos', async () => {
    const creado = await service.save(datos);
    expect(service.getById(creado.id)?.detalle).toBe('Cambio de pantalla');

    await service.update(creado.id, { estado: 'Aceptado' });
    expect(service.getById(creado.id)?.estado).toBe('Aceptado');

    await service.delete(creado.id);
    expect(service.getAll()).toEqual([]);
  });

  it('registra el historial de generación, envíos e impresiones', async () => {
    const creado = await service.save(datos);
    expect(creado.historial?.length).toBe(1);
    expect(creado.historial?.[0].evento).toBe('Presupuesto generado');

    await service.registrarEvento(creado.id, 'Enviado por WhatsApp');
    await service.registrarEvento(creado.id, 'Impreso');
    const historial = service.getById(creado.id)?.historial ?? [];
    expect(historial.map(h => h.evento)).toEqual([
      'Presupuesto generado', 'Enviado por WhatsApp', 'Impreso'
    ]);
  });

  it('asigna identificadores únicos aunque se guarden en el mismo milisegundo', async () => {
    const primero = await service.save(datos);
    const segundo = await service.save(datos);

    expect(segundo.id).toBeGreaterThan(primero.id);
    expect(service.getAll().map(p => p.id)).toEqual([primero.id, segundo.id]);
  });

  it('permite un presupuesto independiente sin orden vinculada', async () => {
    const creado = await service.save(datos);
    expect(creado.ordenId).toBeUndefined();
    expect(creado.ordenNro).toBeUndefined();
  });

  it('mueve un presupuesto a ensamblaje y lo quita al finalizar', async () => {
    const creado = await service.save({ ...datos, estado: 'Aceptado' });

    await service.moverAEnsamblar(creado.id, 'Pendiente');
    expect(service.getById(creado.id)?.estadoEnsamblaje).toBe('Pendiente');
    expect(service.getParaEnsamblar().map(p => p.id)).toEqual([creado.id]);

    await service.moverAEnsamblar(creado.id, 'En ensamblaje');
    expect(service.getById(creado.id)?.estadoEnsamblaje).toBe('En ensamblaje');

    await service.moverAEnsamblar(creado.id, 'Ensamblado');
    expect(service.getParaEnsamblar()).toEqual([]);
    expect(service.getById(creado.id)?.historial?.map(h => h.evento))
      .toContain('Ensamblaje finalizado');
  });
});
