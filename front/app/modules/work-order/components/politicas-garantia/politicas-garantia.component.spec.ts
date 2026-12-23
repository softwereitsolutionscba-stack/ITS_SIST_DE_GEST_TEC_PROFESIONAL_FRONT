import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkOrder } from '../../work-order.service';
import { PoliticasGarantiaComponent } from './politicas-garantia.component';

describe('PoliticasGarantiaComponent', () => {
  let fixture: ComponentFixture<PoliticasGarantiaComponent>;
  let component: PoliticasGarantiaComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PoliticasGarantiaComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(PoliticasGarantiaComponent);
    component = fixture.componentInstance;
  });

  it('reutiliza la política con vigencia y aviso sin costo', () => {
    component.orden = {
      id: 1, nro: 1, estado: 'Ingresada', fecha: '29/11/2026', nombre: 'Ana Torres',
      telefono: '555', tipoEquipo: 'Notebook', marca: 'Acer', falla: 'No enciende',
      sinCostoPresupuesto: true, diasPresupuesto: 15
    } as WorkOrder;
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('30 días en equipos informáticos');
    expect(texto).toContain('EL PRESUPUESTO INDICADO ES SIN COSTO.');
    expect(texto).toContain('vigencia por 15 días');
  });

  it('avisa que no hay soporte gratuito cuando la orden tiene costo', () => {
    component.orden = {
      id: 1, nro: 1, estado: 'Ingresada', fecha: '29/11/2026', nombre: 'Ana Torres',
      telefono: '555', tipoEquipo: 'Notebook', marca: 'Acer', falla: 'No enciende',
      sinCostoPresupuesto: false
    } as WorkOrder;
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent)
      .toContain('NO SE BRINDA NINGÚN TIPO DE SOPORTE TÉCNICO');
  });
});
