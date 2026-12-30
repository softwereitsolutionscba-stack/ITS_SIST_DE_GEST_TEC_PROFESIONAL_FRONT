import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ApiService, ErrorApi } from '../../datos/api.service';
import { CambiosComponent } from './cambios.component';

describe('CambiosComponent', () => {
  let fixture: ComponentFixture<CambiosComponent>;
  let get: jasmine.Spy;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const refrescar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };

  beforeEach(async () => {
    get = jasmine.createSpy('get').and.resolveTo({
      hayMas: false, personas: ['Ana', 'Luis'],
      cambios: [
        { id: 2, fecha: '2026-12-26T18:40:00Z', usuario: 'Ana', accion: 'Borró', tipo: 'Cliente', nombre: 'Juan Pérez' },
        { id: 1, fecha: '2026-12-26T02:30:00Z', usuario: 'Luis', accion: 'Modificó', tipo: 'Orden', nombre: 'Orden #5 · Eva', detalle: 'Estado: Ingresada → Lista' },
      ],
    });
    TestBed.configureTestingModule({ imports: [CambiosComponent], providers: [{ provide: ApiService, useValue: { get } }] });
    fixture = TestBed.createComponent(CambiosComponent);
    await refrescar();
  });

  it('muestra quién hizo qué y cuándo, con la hora de Argentina', () => {
    for (const parte of ['26/12/2026 15:40', 'Ana', 'Borró', 'Juan Pérez', '25/12/2026 23:30', 'Estado: Ingresada → Lista']) expect(texto()).toContain(parte);
  });

  it('pide al servidor los filtros de persona y fecha', async () => {
    const c = fixture.componentInstance;
    c.persona = 'Ana'; c.desde = '2026-12-01'; c.hasta = '2026-12-31';
    await c.cargar();
    expect(get).toHaveBeenCalledWith('/cambios?usuario=Ana&desde=2026-12-01&hasta=2026-12-31');
    c.limpiar();
    expect(get).toHaveBeenCalledWith('/cambios');
  });

  it('busca sin importar acentos ni mayúsculas', async () => {
    fixture.componentInstance.busqueda = 'juan perez';
    await refrescar();
    expect(texto()).toContain('Juan Pérez');
    expect(texto()).not.toContain('Orden #5');
    fixture.componentInstance.busqueda = 'nada';
    await refrescar();
    expect(texto()).toContain('No hay cambios que coincidan');
  });

  it('si no puede cargar ofrece reintentar', async () => {
    get.and.rejectWith(new ErrorApi('Sin conexión.', 0));
    await fixture.componentInstance.cargar();
    await refrescar();
    expect(texto()).toContain('Reintentar');
  });
});
