import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlmacenApi } from '../../datos/almacen-api.service';
import { ErrorApi } from '../../datos/api.service';
import { AvisosService } from '../../ui/avisos.service';
import { PapeleraComponent, RegistroBorrado } from './papelera.component';

describe('PapeleraComponent', () => {
  let fixture: ComponentFixture<PapeleraComponent>;
  let guardados: RegistroBorrado[];
  let restaurar: jasmine.Spy;
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const refrescar = async () => { await fixture.whenStable(); fixture.detectChanges(); };

  beforeEach(async () => {
    guardados = [{
      id: 7, tipo: 'OrdenTrabajo', nombre: 'Orden #5 · Ana', detalle: 'Notebook HP', borradoPor: 'Laura',
      borradoEn: '2026-12-29T02:30:00Z', seEliminaEn: new Date(Date.now() + 86_400_000 * 2.5).toISOString(),
    }];
    restaurar = jasmine.createSpy('restaurar').and.callFake(async () => { guardados = []; });
    TestBed.configureTestingModule({
      imports: [PapeleraComponent],
      providers: [{ provide: AlmacenApi, useValue: { papelera: async () => guardados, restaurar } }]
    });
    fixture = TestBed.createComponent(PapeleraComponent);
    fixture.detectChanges();
    await refrescar();
  });

  it('muestra qué se borró, quién, cuándo y cuánto falta para que se elimine', () => {
    for (const parte of ['Orden #5 · Ana', 'Notebook HP', 'Laura', '28/12/2026 23:30', 'En 3 días']) expect(texto()).toContain(parte);
  });

  it('al restaurar avisa y lo saca de la lista', async () => {
    const avisar = spyOn(TestBed.inject(AvisosService), 'mostrar');
    (fixture.nativeElement.querySelector('td button') as HTMLButtonElement).click();
    await refrescar();
    expect(restaurar).toHaveBeenCalledWith(7);
    expect(avisar).toHaveBeenCalledWith('success', 'Orden #5 · Ana se restauró.');
    expect(texto()).toContain('La papelera está vacía');
  });

  it('si no se puede restaurar explica el motivo y lo deja en la lista', async () => {
    const avisar = spyOn(TestBed.inject(AvisosService), 'mostrar');
    restaurar.and.rejectWith(new ErrorApi('Ya hay otro usuario con ese nombre.', 409));
    (fixture.nativeElement.querySelector('td button') as HTMLButtonElement).click();
    await refrescar();
    expect(avisar).toHaveBeenCalledWith('error', 'Ya hay otro usuario con ese nombre.');
    expect(texto()).toContain('Orden #5 · Ana');
  });
});
