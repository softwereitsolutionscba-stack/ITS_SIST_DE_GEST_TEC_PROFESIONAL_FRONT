import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [DashboardComponent],
      imports: [RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture.destroy();
    localStorage.clear();
  });

  it('mantiene el resumen del taller, la fecha y muestra la hora en vivo', () => {
    fixture.detectChanges();
    component.horaActual.set(new Date(2026, 10, 29, 10, 5, 3));
    fixture.detectChanges();

    const vista = fixture.nativeElement as HTMLElement;
    expect(vista.querySelector('.page-subtitle')?.textContent).toContain('Resumen general del taller');
    expect(vista.querySelector('.page-header > div:first-child .page-saludo__texto')?.textContent).toBe('Buen día');
    expect(vista.querySelector('.page-saludo__empresa')?.textContent).toBe('IT Solutions - Softwere');
    expect(vista.querySelector('.page-date')?.textContent).toContain('2026');
    expect(vista.querySelector('.page-hora')?.textContent).toBe('10:05:03');
  });

  it('muestra la fecha y la hora en un tamaño más legible', () => {
    fixture.detectChanges();

    const vista = fixture.nativeElement as HTMLElement;
    const fecha = vista.querySelector('.page-date') as HTMLElement;
    const hora = vista.querySelector('.page-hora') as HTMLElement;

    expect(getComputedStyle(fecha).fontSize).toBe('16px');
    expect(getComputedStyle(hora).fontSize).toBe('24px');
  });

  it('cambia el saludo según la hora del día', () => {
    fixture.detectChanges();

    component.horaActual.set(new Date(2026, 10, 29, 15, 0, 0));
    fixture.detectChanges();
    expect(component.saludoEmpresa).toBe('Buenas tardes');

    component.horaActual.set(new Date(2026, 10, 29, 22, 0, 0));
    fixture.detectChanges();
    expect(component.saludoEmpresa).toBe('Buenas noches');
  });

  it('muestra el saludo sin nombre cuando la empresa no está configurada', () => {
    fixture.detectChanges();
    component.horaActual.set(new Date(2026, 10, 29, 9, 0, 0));
    fixture.detectChanges();

    expect(component.saludoEmpresa).toBe('Buen día');
    expect(fixture.nativeElement.querySelector('.page-hora')).toBeTruthy();
  });
});
