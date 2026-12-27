import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { AuthService } from '../../../../core/services/auth.service';
import { hoyISO } from '../../../../core/utils/fechas.utils';
import { UserRole } from '../../../usuarios/usuario.model';
import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { RemitoRetiroComponent } from './remito-retiro.component';

function isoHaceDias(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - dias);
  const anio = String(fecha.getFullYear()).padStart(4, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

describe('RemitoRetiroComponent', () => {
  let fixture: ComponentFixture<RemitoRetiroComponent>;
  let component: RemitoRetiroComponent;
  let orden: WorkOrder;
  let updateSpy: jasmine.Spy;

  const base: WorkOrder = {
    id: 7,
    nro: 7,
    estado: 'Entregada',
    fecha: '01/11/2026',
    nombre: 'Ana Torres',
    apellido: 'Torres',
    telefono: '3515555555',
    dni: '12345678',
    tipoEquipo: 'Notebook',
    marca: 'Acer',
    modelo: 'Aspire 5',
    falla: 'No enciende',
    fechaEntrega: isoHaceDias(45),
    fechaRetiro: hoyISO(),
    garantia: '30 días',
    retiraCliente: true,
    costoEstimado: 20000,
    historial: []
  } as WorkOrder;

  async function configurar(estado: WorkOrder['estado'] = 'Entregada', cambios: Partial<WorkOrder> = {}): Promise<void> {
    orden = { ...base, estado, ...cambios };
    updateSpy = jasmine.createSpy('update').and.callFake((_id: number, datos: Partial<WorkOrder>) => {
      orden = { ...orden, ...datos } as WorkOrder;
      return orden;
    });

    await TestBed.configureTestingModule({
      declarations: [RemitoRetiroComponent],
      imports: [FormsModule, ReactiveFormsModule, RouterTestingModule],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } }
        },
        { provide: WorkOrderService, useValue: { getById: () => orden, update: updateSpy } },
        {
          provide: AuthService,
          useValue: {
            getCurrentUserRole: () => 'Administrador' as UserRole,
            getCurrentUser: () => 'admin'
          }
        }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(RemitoRetiroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => localStorage.removeItem('st_logo_empresa'));

  it('no habilita el remito mientras el equipo no fue retirado', async () => {
    await configurar('Lista para entregar');

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('.remito-a4')).toBeNull();
    expect(raiz.querySelector('.rr-aviso')?.textContent).toContain('El equipo todavía no fue retirado');
    const imprimir = Array.from(raiz.querySelectorAll('button')).find(b => b.textContent?.includes('Imprimir'));
    expect(imprimir?.disabled).toBeTrue();
  });

  it('muestra la marca de agua y solo nombre y apellido del cliente', async () => {
    await configurar();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('REMITO DE RETIRO');
    expect(texto).toContain('COMPROBANTE DE RETIRO');
    expect(texto).toContain('Remito de entrega: Ana Torres');
    expect(texto).toContain('A los 45 días de la fecha estimada de retiro');
    expect(texto).toContain(hoyISO().split('-').reverse().join('/'));
    expect(texto).not.toContain('3515555555');
    expect(texto).not.toContain('12345678');
  });

  it('imprime los datos completos cuando retira otra persona', async () => {
    await configurar('Entregada', {
      retiraCliente: false,
      retiradoPor: 'Carlos',
      retiradoApellido: 'Pérez',
      retiradoDni: '99887766',
      retiradoTelefono: '3514444444',
      retiradoRelacion: 'Familiar'
    });

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Carlos Pérez');
    expect(texto).toContain('99887766');
    expect(texto).toContain('3514444444');
    expect(texto).toContain('Familiar');
  });

  it('registra el retiro desde Lista para entregar con la fecha automática', async () => {
    await configurar('Lista para entregar', { retiraCliente: false });
    component.form.patchValue({
      retiradoPor: 'Carlos',
      retiradoApellido: 'Pérez',
      retiradoDni: '99887766',
      retiradoTelefono: '3514444444',
      garantia: '15 días'
    });

    await component.registrarRetiro();

    expect(updateSpy).toHaveBeenCalled();
    const datos = updateSpy.calls.mostRecent().args[1] as Partial<WorkOrder>;
    expect(datos.estado).toBe('Entregada');
    expect(datos.fechaRetiro).toBe(hoyISO());
    expect(datos.retiradoPor).toBe('Carlos');
    expect(datos.retiradoDni).toBe('99887766');
    expect(datos.historial?.some(h => h.a === 'Entregada')).toBeTrue();
  });

  it('permite actualizar la cotización cuando se superó el período de retiro', async () => {
    await configurar();
    expect(component.puedeActualizarCotizacion).toBeTrue();

    component.form.patchValue({ cotizacion: 27500, cotizacionObservaciones: 'Repuesto extra' });
    await component.guardarCotizacion();

    const datos = updateSpy.calls.mostRecent().args[1] as Partial<WorkOrder>;
    expect(datos.costoEstimado).toBe(27500);
    expect(datos.costoFinal).toBe(27500);
    expect(datos.cotizacionActualizadaEn).toBeTruthy();
    expect(datos.historial?.some(h => h.a === 'Cotización actualizada')).toBeTrue();
  });

  it('oculta la actualización de cotización antes de vencer el retiro', async () => {
    await configurar('Entregada', { fechaEntrega: hoyISO(), fechaRetiro: hoyISO() });

    expect(component.periodoSuperado).toBeFalse();
    expect(component.puedeActualizarCotizacion).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).querySelector('.rr-card--cotizacion')).toBeNull();
  });

  it('habilita la cotización vencida en una orden heredada sin fecha de retiro', async () => {
    await configurar('Entregada', { fechaRetiro: undefined });

    expect(component.periodoSuperado).toBeTrue();
    expect(component.puedeActualizarCotizacion).toBeTrue();
  });

  it('persiste la fecha de retiro cuando se corrige desde el formulario', async () => {
    await configurar();
    component.form.patchValue({ fechaRetiro: '2026-11-20' });

    await component.guardarDatosRetiro();

    const datos = updateSpy.calls.mostRecent().args[1] as Partial<WorkOrder>;
    expect(datos.fechaRetiro).toBe('2026-11-20');
  });
});
