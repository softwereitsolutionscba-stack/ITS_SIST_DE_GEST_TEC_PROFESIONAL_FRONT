import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { HorasDesarrolloLocal } from './horas-desarrollo.local';

describe('HorasDesarrolloLocal (doble de prueba)', () => {
  let service: HorasDesarrolloLocal;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [RouterTestingModule], providers: [HorasDesarrolloLocal] });
    service = TestBed.inject(HorasDesarrolloLocal);
  });

  afterEach(() => localStorage.clear());

  it('siembra el registro histórico y la credencial demo', () => {
    expect(service.getAll().length).toBe(1);
    expect(service.getAll()[0].cargaHistorica).toBeTrue();
    expect(service.getCredencial()?.usuario).toBe('cliente-demo');
    expect(service.getLicencia().modalidad).toBe('demo');
  });

  it('guarda, edita y elimina registros', async () => {
    const creado = await service.crearRegistro({
      proyecto: 'Proyecto A',
      fecha: '2026-11-28',
      horaInicio: '09:00',
      modulo: 'Módulo 1',
      actividad: 'Desarrollo',
      descripcion: 'Trabajo',
      horas: 1,
    });

    expect(service.getById(creado.id)?.horas).toBe(1);
    await service.guardar({ ...creado, horas: 2 });
    expect(service.getById(creado.id)?.horas).toBe(2);
    expect(service.getAll().filter(r => r.id === creado.id).length).toBe(1);

    await service.eliminar(creado.id);
    expect(service.getById(creado.id)).toBeUndefined();
  });

  it('mantiene una sola tarea activa y calcula la duración al finalizar', async () => {
    const activo = await service.iniciarCronometro({
      proyecto: 'Proyecto B',
      fecha: '2026-11-28',
      horaInicio: '10:00',
      modulo: 'Pruebas generales del sistema',
      actividad: 'Mantenimiento',
      descripcion: 'Pruebas generales',
    });

    expect(service.getCronometroActivoId()).toBe(activo.id);
    expect(() => service.iniciarCronometro({
      proyecto: 'Otro', fecha: '2026-11-28', horaInicio: '11:00',
      modulo: 'Módulo', actividad: 'Desarrollo', descripcion: 'Otro',
    })).toThrowError(/Ya hay una tarea en curso/);

    await service.guardar({ ...activo, cronometroInicioMs: Date.now() - 65000 });
    await service.pausarCronometro(activo.id);
    const pausado = service.getById(activo.id)!;
    expect(pausado.cronometroPausado).toBeTrue();

    await service.reanudarCronometro(activo.id);
    const finalizado = await service.finalizarCronometro(activo.id);
    expect(finalizado.estado).toBe('Finalizado');
    expect(finalizado.minutos).toBe(1);
    expect(service.getCronometroActivoId()).toBeNull();
  });

  it('guarda el valor por hora y la moneda', async () => {
    expect(service.getConfiguracion()).toEqual({ valorHora: 40000, moneda: 'ARS' });
    expect(await service.guardarConfiguracion(55500, 'ARS')).toEqual({ valorHora: 55500, moneda: 'ARS' });
    expect(service.getConfiguracion().valorHora).toBe(55500);
  });

  it('activa la licencia final solo con la credencial correcta', async () => {
    expect(await service.activarLicencia('cliente-demo', 'incorrecta')).toBeFalse();
    expect(service.getLicencia().modalidad).toBe('demo');

    expect(await service.activarLicencia('cliente-demo', 'DemoFinal2026!')).toBeTrue();
    expect(service.getLicencia().modalidad).toBe('final');
    expect(service.getLicencia().activadaEn).toBeTruthy();
    expect(service.licenciaVigente()).toBeTrue();

    await service.crearCredencial('nuevo-it', 'OtraClave2026!');
    expect(await service.activarLicencia('nuevo-it', 'OtraClave2026!')).toBeTrue();
    expect(service.getCredencial()?.usuario).toBe('nuevo-it');
  });
});
