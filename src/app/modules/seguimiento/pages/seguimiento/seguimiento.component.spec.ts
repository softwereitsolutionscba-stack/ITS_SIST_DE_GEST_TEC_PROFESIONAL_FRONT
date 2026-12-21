import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { WorkOrder } from '../../../work-order/work-order.service';
import { SeguimientoComponent } from './seguimiento.component';

describe('SeguimientoComponent', () => {
  let component: SeguimientoComponent;
  let fixture: ComponentFixture<SeguimientoComponent>;

  const orden: WorkOrder = {
    id: 7,
    nro: 22,
    estado: 'En Reparación Interna',
    fecha: '27/11/2026',
    nombre: 'Ana',
    apellido: 'Torres',
    telefono: '3511111111',
    tipoEquipo: 'Celular',
    marca: 'Samsung',
    modelo: 'A56',
    falla: 'Pantalla rota'
  };

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('work_orders', JSON.stringify([orden]));

    await TestBed.configureTestingModule({
      imports: [SeguimientoComponent],
      providers: [{
        provide: ActivatedRoute,
        useValue: {
          snapshot: { paramMap: convertToParamMap({ id: 7 }) }
        }
      }]
    }).compileComponents();

    fixture = TestBed.createComponent(SeguimientoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('pide el número de orden al llegar desde el QR y valida al escribirlo', () => {
    expect(component.validado).toBeFalse();
    expect(component.porQr).toBeTrue();

    let texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('QR leído · confirmá tu número de orden');
    expect(texto).toContain('Confirmá tu número de orden');

    component.onNroChange('22');
    fixture.detectChanges();

    expect(component.validado).toBeTrue();
    expect(component.porQr).toBeTrue();
    expect(component.ordenVisible?.nro).toBe(22);
    expect(component.pasoActual).toBe(3);

    texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Número confirmado');
    expect(texto).toContain('Pantalla rota');
  });
});
