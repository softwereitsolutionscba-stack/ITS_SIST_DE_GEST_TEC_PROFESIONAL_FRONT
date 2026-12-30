import { TestBed } from '@angular/core/testing';

import { AuthService } from './auth.service';
import { TemaService } from './tema.service';

describe('TemaService', () => {
  let usuario = 1;
  let tema: TemaService;
  const oscuro = () => document.documentElement.hasAttribute('data-oscuro');
  const limpiar = () => ['soporte_tema_1', 'soporte_tema_2'].forEach(k => localStorage.removeItem(k));

  beforeEach(() => {
    limpiar();
    usuario = 1;
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { getCurrentUserId: () => usuario } }] });
    tema = TestBed.inject(TemaService);
  });

  afterEach(() => { tema.quitar(); limpiar(); });

  it('empieza en modo claro y recuerda el que eligió cada persona', () => {
    tema.aplicar();
    expect(oscuro()).toBeFalse();
    tema.alternar();
    expect(oscuro()).toBeTrue();

    usuario = 2;
    tema.aplicar();
    expect(oscuro()).toBeFalse();
    usuario = 1;
    tema.aplicar();
    expect(oscuro()).toBeTrue();
  });

  it('al salir vuelve a claro sin olvidar la elección', () => {
    tema.alternar();
    tema.quitar();
    expect(oscuro()).toBeFalse();
    tema.aplicar();
    expect(oscuro()).toBeTrue();
  });
});
