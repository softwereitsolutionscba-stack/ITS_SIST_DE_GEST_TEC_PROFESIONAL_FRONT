import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { PrintOrderComponent } from './print-order.component';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';

describe('PrintOrderComponent', () => {
  let component: PrintOrderComponent;
  let fixture: ComponentFixture<PrintOrderComponent>;
  let orden: WorkOrder;

  beforeEach(async () => {
    localStorage.removeItem('st_logo_empresa');
    orden = {
      id: 1,
      nro: 1,
      estado: 'Ingresada',
      fecha: '26/11/2026',
      nombre: 'Ana Torres',
      telefono: '555555',
      tipoEquipo: 'Notebook',
      marca: 'Acer',
      falla: 'No enciende',
      soloPresupuesto: true,
      costoEstimado: 20000
    } as WorkOrder;

    await TestBed.configureTestingModule({
      declarations: [PrintOrderComponent],
      imports: [FechaPipe, FormsModule, RouterTestingModule],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '1' }),
              queryParamMap: convertToParamMap({})
            }
          }
        },
        { provide: WorkOrderService, useValue: { getById: () => orden } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PrintOrderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem('st_logo_empresa'));

  it('muestra la opción de impresión compacta solo cuando es presupuesto', () => {
    expect(fixture.nativeElement.querySelector('.toggle-compacto')).toBeTruthy();

    component.orden = { ...orden, soloPresupuesto: false };
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.toggle-compacto')).toBeNull();
  });

  it('oculta accesorios en el comprobante cuando el check está desactivado', () => {
    component.orden = { ...orden, accesoriosHabilitados: false, accesorios: 'Cargador' };
    fixture.detectChanges();

    expect(component.mostrarAccesorios).toBeFalse();
    expect(fixture.nativeElement.textContent).not.toContain('Se recibe con/accesorios:');

    component.orden = { ...orden, accesoriosHabilitados: true, accesorios: 'Cargador' };
    fixture.detectChanges();

    expect(component.mostrarAccesorios).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Se recibe con/accesorios:');
  });

  it('aplica el modo compacto solo al presupuesto de órdenes de trabajo', () => {
    component.compacto = true;
    fixture.detectChanges();
    const a4 = fixture.nativeElement.querySelector('.a4');

    expect(component.aplicarCompacto).toBeTrue();
    expect(a4.classList.contains('a4--compacto')).toBeTrue();

    component.orden = { ...orden, soloPresupuesto: false };
    fixture.detectChanges();

    expect(component.aplicarCompacto).toBeFalse();
    expect(a4.classList.contains('a4--compacto')).toBeFalse();
  });

  it('muestra el logo solo en el presupuesto y en la copia cliente, nunca en la copia técnica', () => {
    localStorage.setItem('st_logo_empresa', JSON.stringify({
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      nombre: 'marca.png',
      tipo: 'image/png',
      actualizadoEn: '2026-11-29T10:00:00.000Z',
    }));
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('.a4__brand .a4__logo')).toBeTruthy();
    expect(raiz.querySelector('.copy-cliente .cc__logo')).toBeTruthy();

    component.orden = { ...orden, soloPresupuesto: false };
    fixture.detectChanges();

    expect(raiz.querySelector('.a4__brand .a4__logo')).toBeNull();
    expect(raiz.querySelector('.copy-cliente .cc__logo')).toBeTruthy();
  });

  it('ordena observaciones, falla y presupuesto con el texto fijo junto al valor', () => {
    component.orden = {
      ...orden,
      observaciones: 'Equipo ingresado con cargador.',
      diasPresupuesto: 15,
      politicaPresupuesto: 'descontar'
    };
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const titulos = Array.from(raiz.querySelectorAll('.a4__section-title'))
      .map(titulo => titulo.textContent.trim());
    const observaciones = titulos.indexOf('OBSERVACIONES AL INGRESAR:');
    const falla = titulos.indexOf('FALLA A REPARAR/PRESUPUESTAR:');
    const presupuesto = titulos.indexOf('PRESUPUESTO:');

    expect(observaciones).toBeGreaterThan(-1);
    expect(observaciones).toBeLessThan(falla);
    expect(falla).toBeLessThan(presupuesto);
    expect(raiz.textContent).toContain('VALOR DEL PRESUPUESTO:');
    expect(raiz.textContent).toContain('20.000');
    expect(raiz.querySelector('.presupuesto-nota')?.textContent).toContain(
      'el mismo se descuenta en caso de aceptar la reparación'
    );

    component.orden = { ...component.orden!, soloPresupuesto: false };
    fixture.detectChanges();

    expect(raiz.querySelector('.presupuesto-nota')).toBeNull();
  });

  it('rotula cada accesorio con el cliente y el número de orden', () => {
    component.orden = {
      ...orden,
      nro: 4321,
      dni: '30123456',
      accesoriosHabilitados: true,
      accesorios: 'Cargador, Funda; auriculares'
    };
    fixture.detectChanges();

    expect(component.accesoriosRotulados).toEqual([
      'Cargador (CTE: 30123456 / ORD:4321)',
      'Funda (CTE: 30123456 / ORD:4321)',
      'auriculares (CTE: 30123456 / ORD:4321)'
    ]);
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('.cc__accesorio').length).toBe(3);
    expect(raiz.textContent).toContain('Cargador (CTE: 30123456 / ORD:4321)');
  });

  it('no imprime el costo mínimo cuando el check está desactivado', () => {
    component.orden = { ...orden, tipoEquipo: 'Notebook', costoMinimoReparacion: 8000, cobrarCostoMinimo: true };
    fixture.detectChanges();
    expect(component.costoMinimoReparacion).toBe(8000);
    expect(fixture.nativeElement.textContent).toContain('8.000');

    component.orden = { ...component.orden!, cobrarCostoMinimo: false };
    fixture.detectChanges();
    expect(component.costoMinimoReparacion).toBe(0);
    expect(fixture.nativeElement.textContent).not.toContain('8.000');
    expect(fixture.nativeElement.textContent).not.toContain('COSTO MÍNIMO DE TODA REPARACIÓN');
  });

  it('informa “NO SE COBRA PRESUPUESTO” en la copia cliente cuando no se cobra', () => {
    component.orden = { ...orden, politicaPresupuesto: 'noCobrar', costoEstimado: 20000 };
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(component.cobraPresupuesto).toBeFalse();
    expect(component.valorPresupuestoMonto).toBeNull();
    expect(raiz.querySelector('.cc__valor-presupuesto')?.textContent).toContain('presupuesto:');
    expect(raiz.querySelector('.cc__valor-presupuesto')?.textContent).toContain('NO SE COBRA PRESUPUESTO');
    expect(raiz.querySelector('.presupuesto-nota')).toBeNull();
  });

  it('avisa el descuento del presupuesto al completar la reparación', () => {
    component.orden = {
      ...orden,
      estado: 'Lista para entregar',
      politicaPresupuesto: 'cobrar',
      costoEstimado: 20000,
      costoFinal: 45000
    };
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const aviso = raiz.querySelector('.a4__aviso-descuento');
    expect(component.mostrarAvisoDescuentoPresupuesto).toBeTrue();
    expect(aviso?.textContent).toContain('20.000');

    // El presupuesto abonado se descuenta del saldo a pagar.
    expect(raiz.querySelector('.presupuesto-item--descuento')?.textContent).toContain('20.000');
    expect(component.saldoFinal).toBe(25000);
  });

  it('no descuenta el presupuesto mientras la reparación no está completada', () => {
    component.orden = {
      ...orden,
      estado: 'En Reparación Interna',
      politicaPresupuesto: 'cobrar',
      costoEstimado: 20000,
      costoFinal: 45000
    };
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(component.mostrarAvisoDescuentoPresupuesto).toBeFalse();
    expect(raiz.querySelector('.presupuesto-item--descuento')).toBeNull();
    expect(component.saldoFinal).toBe(45000);
  });

  it('muestra el mismo valor de presupuesto en la copia técnica y en la del cliente', () => {
    component.orden = {
      ...orden, politicaPresupuesto: 'cobrar', costoEstimado: 10000, sena: 5000,
      costoTotalCalculado: 20000, montoTotal: 5000, saldoPagar: 5000
    };
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const tecnica = raiz.querySelector('.presupuesto-item--valor')?.textContent;
    expect(tecnica).toContain('VALOR DEL PRESUPUESTO:');
    expect(tecnica).toContain('$ 10.000');
    expect(raiz.querySelector('.cc__valor-presupuesto')?.textContent).toContain('$ 10.000');
    expect(component.saldoAbonarConDescuento).toBe(5000);
  });

  it('el total impreso menos la seña y los pagos da el saldo', () => {
    component.orden = {
      ...orden, politicaPresupuesto: 'noCobrar', sena: 5000, costoTotalCalculado: 30000, montoTotal: 25000, saldoPagar: 25000,
      pagos: [{ id: 'a', fecha: '2026-12-26', importe: 10000, medio: 'Efectivo', usuario: 'x' }]
    };
    expect(component.totalFinal).toBe(30000);
    expect(component.saldoAbonarConDescuento).toBe(15000);
  });

  it('rotula como total el importe cuando no se cobra el presupuesto', () => {
    component.orden = { ...orden, politicaPresupuesto: 'noCobrar', costoTotalCalculado: 20000, montoTotal: 20000 };
    expect(component.etiquetaImportePresupuesto).toBe('TOTAL:');
    expect(component.importePresupuestoTexto).toBe('$ 20.000');
  });

  it('la clave del equipo sale solo en la parte del cliente', () => {
    Object.assign(orden, { tipoBloqueo: 'PIN', pin: '4821' });
    fixture.detectChanges();
    const vista: HTMLElement = fixture.nativeElement;
    expect(vista.querySelector('.security-box')!.textContent).toContain('••••');
    expect(vista.querySelector('.security-box')!.textContent).not.toContain('4821');
    expect(vista.querySelector('.copy-cliente')!.textContent).toContain('PIN 4821');
  });

  it('imprime el patrón como secuencia y la lista de control en el comprobante que firma el cliente', () => {
    Object.assign(orden, { tipoBloqueo: 'Patrón', pin: '1258', listaControl: { enciende: 'si', camara: 'no' } });
    fixture.detectChanges();
    const cliente = fixture.nativeElement.querySelector('.copy-cliente').textContent;
    expect(cliente).toContain('Patrón 1 - 2 - 5 - 8');
    expect(cliente).toMatch(/Enciende: SÍ · Cámara: NO/);
    expect(cliente).not.toContain('Audio');
  });

  it('descuenta los pagos del saldo', () => {
    Object.assign(orden, { estado: 'Entregada', costoFinal: 50000, sena: 10000, politicaPresupuesto: 'noCobrar',
      pagos: [{ id: 'a', fecha: '2026-12-26', importe: 15000, medio: 'Efectivo', usuario: 'x' }] });
    fixture.detectChanges();
    expect(component.saldoFinal).toBe(25000);
    expect(fixture.nativeElement.textContent).toContain('PAGOS RECIBIDOS');
  });
});
