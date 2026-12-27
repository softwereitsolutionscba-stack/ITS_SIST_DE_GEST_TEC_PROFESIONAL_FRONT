import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { AppComponent } from './app.component';
import { UiGlobalComponent } from './core/ui/ui-global.component';
import { APP_DESCRIPCION, APP_TITULO } from './core/version';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AppComponent],
      imports: [RouterTestingModule, UiGlobalComponent]
    }).compileComponents();
  });

  it('debe crear la aplicación', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('aplica la versión única al título y a la descripción del navegador', () => {
    const descripcion = document.createElement('meta');
    descripcion.setAttribute('name', 'description');
    document.head.appendChild(descripcion);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(document.title).toBe(APP_TITULO);
    expect(descripcion.getAttribute('content')).toBe(APP_DESCRIPCION);

    descripcion.remove();
  });
});
