import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Almacen } from '../datos/almacen';
import { AlmacenApi } from '../datos/almacen-api.service';
import { AvisoEdicionComponent } from '../ui/aviso-edicion.component';
import { ConfirmacionService } from '../ui/confirmacion.service';
import { AuthService } from './auth.service';
import { alHaberNovedades, ControlEdicion, NovedadesService } from './novedades.service';

@Component({ standalone: true, imports: [AvisoEdicionComponent], template: '<app-aviso-edicion [control]="edicion"></app-aviso-edicion>' })
class FormularioDePrueba {
  readonly edicion = new ControlEdicion('ordenes', 'esta orden');
  lecturas = 0;
  constructor() { alHaberNovedades(() => this.lecturas++); }
}

describe('NovedadesService', () => {
  let servicio: NovedadesService;
  let pedidos: { editando?: string }[];
  let respuesta: { version: number; tambien: string[] };
  let falla: boolean;
  let orden: Record<string, unknown>;
  let hayCambios: boolean;
  let fixture: ComponentFixture<FormularioDePrueba>;
  const datos = { version: 1 };
  const almacen = {
    datos,
    actualizarSinAviso: async () => { datos.version = respuesta.version; return hayCambios; },
    refrescar: async () => {},
    lista: () => [structuredClone(orden)],
  };
  /** Espera a que termine la consulta en curso. */
  const quieto = async () => { do await new Promise(r => setTimeout(r, 5)); while (servicio['consultando']); };
  const texto = () => { fixture.detectChanges(); return (fixture.nativeElement as HTMLElement).textContent ?? ''; };

  beforeEach(() => {
    pedidos = [];
    respuesta = { version: 1, tambien: [] };
    datos.version = 1;
    falla = false;
    hayCambios = true;
    orden = { id: 5, estado: 'Ingresada', historial: [], pagos: [] };
    spyOn(window, 'fetch').and.callFake(async (_, opciones) => {
      pedidos.push(JSON.parse(String(opciones?.body)));
      if (falla) throw new TypeError('sin conexión');
      return new Response(JSON.stringify(respuesta));
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { getToken: () => 'abc' } },
        { provide: Almacen, useValue: almacen }, { provide: AlmacenApi, useValue: almacen },
      ]
    });
    servicio = TestBed.inject(NovedadesService);
    fixture = TestBed.createComponent(FormularioDePrueba);
  });

  it('avisa a las pantallas solo cuando hay algo distinto', async () => {
    await servicio.consultar();
    expect(fixture.componentInstance.lecturas).toBe(0);

    respuesta.version = 2;
    await servicio.consultar();
    expect(fixture.componentInstance.lecturas).toBe(1);

    // Lo guardó esta misma pantalla: los datos ya estaban.
    respuesta.version = 3;
    hayCambios = false;
    await servicio.consultar();
    expect(fixture.componentInstance.lecturas).toBe(1);
  });

  it('sin conexión no muestra errores y vuelve a intentar', async () => {
    falla = true;
    await expectAsync(servicio.consultar()).toBeResolved();
    falla = false;
    respuesta.version = 2;
    await servicio.consultar();
    expect(fixture.componentInstance.lecturas).toBe(1);
  });

  it('muestra quién más tiene abierta la orden y al salir deja de informarlo', async () => {
    respuesta.tambien = ['Laura'];
    fixture.componentInstance.edicion.abrir(5);
    await quieto();
    expect(pedidos.at(-1)?.editando).toBe('ordenes/5');
    expect(texto()).toContain('Laura también tiene abierta esta orden');

    respuesta.tambien = [];
    fixture.destroy();
    await quieto();
    expect(pedidos.at(-1)?.editando).toBeUndefined();
    expect(servicio.tambien()).toEqual([]);
  });

  it('antes de guardar pregunta solo si otra persona cambió la orden', async () => {
    const preguntar = spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(false);
    const { edicion } = fixture.componentInstance;
    expect(await edicion.puedeGuardar()).toBeTrue();
    edicion.abrir(5);

    // Un pago o el historial no se pisan al guardar.
    orden = { ...orden, pagos: [{ id: 1 }], historial: [{}] };
    expect(await edicion.puedeGuardar()).toBeTrue();
    expect(preguntar).not.toHaveBeenCalled();

    orden = { ...orden, estado: 'Aceptada' };
    expect(await edicion.puedeGuardar()).toBeFalse();
    expect(texto()).toContain('Otra persona guardó cambios en esta orden');

    preguntar.and.resolveTo(true);
    expect(await edicion.puedeGuardar()).toBeTrue();
    expect(await edicion.puedeGuardar()).toBeTrue();
    expect(preguntar).toHaveBeenCalledTimes(2);
    expect(texto()).not.toContain('Otra persona');
  });

  it('avisa enseguida si la orden cambió mientras se edita', async () => {
    fixture.componentInstance.edicion.abrir(5);
    await quieto();
    orden = { ...orden, estado: 'Lista' };
    respuesta.version = 2;
    await servicio.consultar();
    expect(texto()).toContain('Ver los cambios');
  });
});
