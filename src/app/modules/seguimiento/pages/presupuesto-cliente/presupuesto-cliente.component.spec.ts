import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { ApiService, ErrorApi } from '../../../../core/datos/api.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { PresupuestoCliente, PresupuestoClienteComponent } from './presupuesto-cliente.component';

describe('PresupuestoClienteComponent', () => {
  let fixture: ComponentFixture<PresupuestoClienteComponent>;
  let get: jasmine.Spy, post: jasmine.Spy, preguntar: jasmine.Spy;
  const presupuesto: PresupuestoCliente = {
    nro: 8, fecha: '2026-12-29', nombre: 'Ana', tipo: 'Reparación', detalleGeneral: 'Cambio de pantalla', sinCosto: false, costo: 85000,
    dias: 7, venceEl: '2027-01-05', fechaEntrega: '', politica: 'noCobrar', estado: 'Pendiente', puedeResponder: true, vencido: false,
  };
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const refrescar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  const tocar = async (nombre: string) => {
    const botones = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    botones.find(b => b.textContent?.includes(nombre))!.click();
    await refrescar();
  };

  beforeEach(() => {
    get = jasmine.createSpy('get').and.resolveTo(presupuesto);
    post = jasmine.createSpy('post').and.callFake(async (_: string, r: { acepta: boolean }) =>
      ({ ...presupuesto, estado: r.acepta ? 'Aceptado' : 'Rechazado', puedeResponder: false }));
    TestBed.configureTestingModule({
      imports: [PresupuestoClienteComponent],
      providers: [
        { provide: ApiService, useValue: { get, post } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ enlace: 'abc123' }) } } },
      ]
    });
    preguntar = spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(true);
    fixture = TestBed.createComponent(PresupuestoClienteComponent);
  });

  it('muestra el detalle, el precio y hasta cuándo vale', async () => {
    await refrescar();
    expect(get).toHaveBeenCalledWith('/presupuesto-cliente/abc123');
    for (const parte of ['Hola, Ana', '#8', 'Cambio de pantalla', '85.000', '05/01/2027']) expect(texto()).toContain(parte);
  });

  it('acepta después de confirmar y ya no deja responder', async () => {
    await refrescar();
    await tocar('Aceptar presupuesto');
    expect(post).toHaveBeenCalledWith('/presupuesto-cliente/abc123/responder', { acepta: true });
    expect(texto()).toContain('Aceptaste este presupuesto');
    expect(texto()).not.toContain('Rechazar');
  });

  it('si no confirma, no envía nada', async () => {
    preguntar.and.resolveTo(false);
    await refrescar();
    await tocar('Rechazar');
    expect(post).not.toHaveBeenCalled();
  });

  it('si el servidor no lo permite, explica el motivo', async () => {
    post.and.rejectWith(new ErrorApi('Este presupuesto ya fue respondido.', 409));
    await refrescar();
    await tocar('Rechazar');
    expect(texto()).toContain('Este presupuesto ya fue respondido.');
  });

  it('avisa si está vencido o si el enlace no existe', async () => {
    get.and.resolveTo({ ...presupuesto, vencido: true, puedeResponder: false });
    await refrescar();
    expect(texto()).toContain('Este presupuesto está vencido');
    expect(texto()).not.toContain('Aceptar presupuesto');
    get.and.rejectWith(new ErrorApi('No encontramos ese presupuesto.', 404));
    await fixture.componentInstance.cargar();
    await refrescar();
    expect(texto()).toContain('No encontramos ese presupuesto.');
  });
});
