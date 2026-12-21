import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { RedirectModuloUnificadoComponent } from './redirect-modulo-unificado.component';

describe('RedirectModuloUnificadoComponent', () => {
  it('abre el módulo único con la pestaña de horas activa', async () => {
    const navigate = jasmine.createSpy('navigate');

    await TestBed.configureTestingModule({
      imports: [RedirectModuloUnificadoComponent],
      providers: [{ provide: Router, useValue: { navigate } }]
    }).compileComponents();

    const fixture = TestBed.createComponent(RedirectModuloUnificadoComponent);
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/avisos-reportes'], {
      queryParams: { seccion: 'horas' },
      replaceUrl: true
    });
    fixture.destroy();
  });
});
