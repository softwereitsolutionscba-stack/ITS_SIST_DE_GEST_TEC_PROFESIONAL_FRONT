import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { responder } from '../../../testing/http';
import { HorasDesarrolloService } from './horas-desarrollo.service';

describe('HorasDesarrolloService (contrato con el servidor)', () => {
  let service: HorasDesarrolloService;
  const borrador = {
    proyecto: 'A', fecha: '2026-11-28', horaInicio: '09:00', modulo: 'M', actividad: 'Desarrollo' as const, descripcion: 'D'
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      providers: [provideHttpClientTesting(), { provide: HorasDesarrolloService, useClass: HorasDesarrolloService }]
    });
    service = TestBed.inject(HorasDesarrolloService);
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sigue la tarea activa desde que inicia hasta que finaliza', async () => {
    const inicio = service.iniciarCronometro(borrador);
    await responder('POST', '/horas-desarrollo/cronometro', { ...borrador, id: 'h-1', estado: 'En curso' });
    await inicio;
    expect(service.getCronometroActivo()?.id).toBe('h-1');

    const fin = service.finalizarCronometro('h-1');
    const enviado = await responder('POST', '/horas-desarrollo/h-1/finalizar', { ...borrador, id: 'h-1', estado: 'Finalizado' });
    await fin;
    expect(enviado.horaFin).toMatch(/^\d\d:\d\d$/);
    expect(service.getCronometroActivo()).toBeUndefined();
    expect(service.getAll().length).toBe(1);
  });

  it('distingue una credencial incorrecta de un error del servidor', async () => {
    const mal = service.activarLicencia('x', 'mala');
    await responder('POST', '/horas-desarrollo/licencia/activar', { error: 'Incorrectos' }, 400);
    expect(await mal).toBeFalse();

    const caido = expectAsync(service.activarLicencia('x', 'y')).toBeRejectedWithError(/500/);
    await responder('POST', '/horas-desarrollo/licencia/activar', null, 500);
    await caido;
  });
});
