import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { AlmacenLocal } from '../../../../../testing/almacen.local';
import { PresupuestosService } from '../../presupuestos.service';
import { PresupuestoPrintComponent } from './presupuesto-print.component';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';

describe('PresupuestoPrintComponent', () => {
  let component: PresupuestoPrintComponent;
  let fixture: ComponentFixture<PresupuestoPrintComponent>;
  let id: number;

  beforeEach(async () => {
    localStorage.removeItem('st_presupuestos');
    id = (await new PresupuestosService(new AlmacenLocal()).save({
      fecha: '26/11/2026',
      nombre: 'Ana Torres Ruiz',
      apellido: 'Torres Ruiz',
      telefono: '3510000000',
      tipo: 'Reparación',
      consumidorFinal: false,
      detalle: 'Cambio de pantalla',
      detalleGeneral: 'Se revisó placa y se reemplazó pantalla',
      items: [{ tipo: 'Producto / servicio', nombre: 'Reparación de pantalla', precio: 20000 }],
      presupuestoGeneral: true,
      sinCosto: true,
      costo: 0,
      dias: 30,
      fechaEntrega: '26/12/2026',
      politica: 'noCobrar',
      estado: 'Pendiente'
    })).id;

    await TestBed.configureTestingModule({
      declarations: [PresupuestoPrintComponent],
      imports: [FechaPipe, RouterTestingModule],
      providers: [{
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            paramMap: convertToParamMap({ id }),
            queryParamMap: convertToParamMap({})
          }
        }
      }],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PresupuestoPrintComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('st_presupuestos');
    localStorage.removeItem('st_logo_empresa');
  });

  it('muestra Presupuesto general en el título cuando se eligió la opción Otro', () => {
    expect(component.tituloTipo).toBe('GENERAL');
    expect(fixture.nativeElement.querySelector('.a4__titulo').textContent).toContain('PRESUPUESTO GENERAL');
  });

  it('separa nombre y apellido del cliente', () => {
    expect(component.nombreCliente).toBe('Ana');
    expect(component.apellidoCliente).toBe('Torres Ruiz');
  });

  it('imprime Sin costo y la política elegida', () => {
    expect(component.valor).toBe('Sin costo');
    expect(component.politicaTexto).toBe('No se cobra el presupuesto');
  });

  it('muestra equipos, productos y el subtotal en el comprobante', () => {
    const presupuesto = component.presupuesto!;
    presupuesto.items = [
      {
        tipo: 'Equipo',
        nombre: 'Notebook',
        descripcion: 'Lenovo · ThinkPad E14 · Problema: placa',
        precio: 499950
      },
      {
        tipo: 'Producto / servicio',
        nombre: 'Ensamble de PC de escritorio',
        precio: 20000
      }
    ];
    fixture.detectChanges();

    expect(component.tieneItems).toBeTrue();
    expect(component.subtotalItems).toBe(519950);
    const bloque = fixture.nativeElement.querySelector('.pp-items') as HTMLElement;
    expect(bloque.textContent).toContain('Notebook');
    expect(bloque.textContent).toContain('Problema: placa');
    expect(bloque.textContent).toContain('519.950');
  });

  it('no imprime Detalle del trabajo a realizar ni Especificaciones técnicas', () => {
    const presupuesto = component.presupuesto!;
    presupuesto.especificaciones = {
      equipo: 'Celular',
      marca: 'Samsung',
      diagnostico: 'Pantalla rota',
      manoObra: 'Cambio de pantalla',
      manoObraCobrada: true,
      manoObraCosto: 20000,
      plazo: '48 hs',
      camposPersonalizados: [{ etiqueta: 'Garantía extendida', valor: '6 meses' }]
    };
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('.pp-specs')).toBeNull();
    expect(raiz.textContent).not.toContain('Especificaciones técnicas');
    expect(raiz.textContent).not.toContain('Detalle del trabajo a realizar');
    expect(raiz.textContent).not.toContain('Tiempo estimado');
    expect(raiz.textContent).not.toContain('Garantía extendida');
  });

  it('imprime el detalle o descripción y el otro concepto', () => {
    const presupuesto = component.presupuesto!;
    presupuesto.detalleGeneral = 'Se revisó placa y se reemplazó pantalla';
    presupuesto.detalleOtro = 'Capacitación al personal';
    fixture.detectChanges();

    const bloque = fixture.nativeElement.querySelector('.pp-seccion-detalle') as HTMLElement;
    expect(bloque.textContent).toContain('EQUIPOS, PRODUCTOS Y SERVICIOS');
    expect(bloque.textContent).toContain('Se revisó placa y se reemplazó pantalla');
    expect(bloque.textContent).toContain('Capacitación al personal');
  });

  it('imprime el desglose de componentes de un equipo', () => {
    const presupuesto = component.presupuesto!;
    presupuesto.items = [{
      tipo: 'Equipo',
      nombre: 'PC de escritorio',
      descripcion: 'Armada · Gamer',
      precio: 480000,
      componentes: [
        { nombre: 'Procesador', detalle: 'Core i5', precio: 400000 },
        { nombre: 'Memoria RAM', detalle: '16 GB', precio: 80000 }
      ]
    }];
    fixture.detectChanges();

    const bloque = fixture.nativeElement.querySelector('.pp-items') as HTMLElement;
    expect(bloque.textContent).toContain('Desglose / componentes');
    expect(bloque.textContent).toContain('Procesador');
    expect(bloque.textContent).toContain('16 GB');
    expect(bloque.textContent).toContain('400.000');
  });

  it('muestra el logo de la empresa contratante en el presupuesto', () => {
    localStorage.setItem('st_logo_empresa', JSON.stringify({
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      nombre: 'marca.png',
      tipo: 'image/png',
      actualizadoEn: '2026-11-29T10:00:00.000Z',
    }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.a4__brand .a4__logo')).toBeTruthy();
  });
});
