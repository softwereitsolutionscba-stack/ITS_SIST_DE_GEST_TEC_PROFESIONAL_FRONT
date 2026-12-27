import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { AvisosService } from './avisos.service';
import { CargaService } from './carga.service';
import { ConfirmacionService } from './confirmacion.service';
import { UiGlobalComponent } from './ui-global.component';

describe('UiGlobalComponent', () => {
  let fixture: ComponentFixture<UiGlobalComponent>;
  let vista: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(UiGlobalComponent);
    vista = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('muestra los avisos y los quita solos', fakeAsync(() => {
    const avisos = TestBed.inject(AvisosService);
    avisos.mostrar('success', 'Guardado.');
    avisos.mostrar('error', 'No se pudo guardar.');
    fixture.detectChanges();
    expect(vista.querySelectorAll('.ug-aviso').length).toBe(2);
    expect(vista.querySelector('.ug-aviso--error')?.textContent).toContain('No se pudo guardar.');

    tick(4000);
    fixture.detectChanges();
    expect(vista.textContent).not.toContain('Guardado.');
    tick(3000);
    fixture.detectChanges();
    expect(vista.querySelector('.ug-aviso')).toBeNull();
  }));

  it('pregunta con el nombre de lo que se borra y un botón rojo «Eliminar»', async () => {
    const respuesta = TestBed.inject(ConfirmacionService).eliminar('¿Eliminar este cliente?', 'Ana Torres');
    fixture.detectChanges();

    const dialogo = vista.querySelector('dialog') as HTMLDialogElement;
    expect(dialogo.open).toBeTrue();
    expect(dialogo.textContent).toContain('Ana Torres');
    const eliminar = dialogo.querySelector('.ug-btn--peligro') as HTMLButtonElement;
    expect(eliminar.textContent?.trim()).toBe('Eliminar');
    eliminar.click();

    expect(await respuesta).toBeTrue();
    fixture.detectChanges();
    expect(vista.querySelector('dialog')).toBeNull();
  });

  it('cancelar o Escape no borran nada', async () => {
    const respuesta = TestBed.inject(ConfirmacionService).eliminar('¿Eliminar?', 'Ana');
    fixture.detectChanges();
    vista.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(await respuesta).toBeFalse();
  });

  it('indica cuando se están trayendo datos', () => {
    const carga = TestBed.inject(CargaService);
    carga.empezar(false);
    fixture.detectChanges();
    expect(vista.textContent).toContain('Cargando...');

    carga.terminar(false);
    fixture.detectChanges();
    expect(vista.textContent).not.toContain('Cargando...');
  });
});
