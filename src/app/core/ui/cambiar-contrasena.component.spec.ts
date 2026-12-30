import { TestBed } from '@angular/core/testing';

import { UsuariosService } from '../../modules/usuarios/usuarios.service';
import { CambiarContrasenaComponent } from './cambiar-contrasena.component';

describe('CambiarContrasenaComponent', () => {
  let cambiar: jasmine.Spy;
  const crear = (obligatorio = false) => {
    cambiar = jasmine.createSpy().and.resolveTo();
    TestBed.configureTestingModule({ providers: [{ provide: UsuariosService, useValue: { cambiarContrasena: cambiar } }] });
    const f = TestBed.createComponent(CambiarContrasenaComponent);
    f.componentRef.setInput('obligatorio', obligatorio);
    f.detectChanges();
    return f.componentInstance;
  };

  it('no envía nada si la nueva es corta, no coincide o es igual a la actual', async () => {
    const c = crear();
    for (const [actual, nueva, repetida] of [['', 'x', 'x'], ['anterior', 'corta', 'corta'], ['anterior', 'unaNueva123', 'otraNueva123'], ['anterior123', 'anterior123', 'anterior123']]) {
      Object.assign(c, { actual, nueva, repetida });
      await c.guardar();
      expect(c.error()).not.toBe('');
    }
    expect(cambiar).not.toHaveBeenCalled();
  });

  it('guarda y se cierra', async () => {
    const c = crear();
    const cerrado = spyOn(c.cerrado, 'emit');
    Object.assign(c, { actual: 'anterior', nueva: 'unaNueva123', repetida: 'unaNueva123' });
    await c.guardar();
    expect(cambiar).toHaveBeenCalledOnceWith('anterior', 'unaNueva123');
    expect(cerrado).toHaveBeenCalled();
  });

  it('si es obligatorio, cancelar cierra la sesión', () => {
    const c = crear(true);
    const salir = spyOn(c.salir, 'emit'), cerrado = spyOn(c.cerrado, 'emit');
    c.cancelar();
    expect(salir).toHaveBeenCalled();
    expect(cerrado).not.toHaveBeenCalled();
  });
});
