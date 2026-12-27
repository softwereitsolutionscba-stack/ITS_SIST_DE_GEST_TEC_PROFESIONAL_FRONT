import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FechaEntregaPickerComponent } from './fecha-entrega-picker.component';

describe('FechaEntregaPickerComponent', () => {
  let component: FechaEntregaPickerComponent;
  let fixture: ComponentFixture<FechaEntregaPickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FechaEntregaPickerComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(FechaEntregaPickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('abre el almanaque y muestra el mes con sus días', () => {
    const boton = fixture.nativeElement.querySelector('.fecha-picker__toggle') as HTMLButtonElement;
    expect(boton.querySelector('.fecha-picker__icono')?.textContent).toBe('calendar_month');
    expect(boton.querySelector('.fecha-picker__texto')?.textContent).toBe('Seleccioná una fecha');
    expect(boton.getAttribute('aria-label')).toBe('Abrir almanaque');

    boton.click();
    fixture.detectChanges();

    expect(component.abierto).toBeTrue();
    expect(boton.getAttribute('aria-label')).toBe('Cerrar almanaque');
    expect(fixture.nativeElement.querySelector('.fecha-picker__panel')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.fecha-picker__dia').length).toBeGreaterThan(27);
    expect(fixture.nativeElement.querySelector('.fecha-picker__selector')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.fecha-picker__select')).toBeFalsy();
  });

  it('emite la fecha elegida al tocar un día hábil', () => {
    const emitido: string[] = [];
    component.valueChange.subscribe(fecha => emitido.push(fecha));
    component.toggle();

    const dia = component.dias.find(d => !d.pasado && d.numero > 0)!;
    component.elegirDia(dia);

    expect(emitido).toEqual([dia.iso]);
    expect(component.abierto).toBeFalse();
  });

  it('calcula la fecha con el selector de días', () => {
    const emitido: string[] = [];
    component.valueChange.subscribe(fecha => emitido.push(fecha));

    const hoy = new Date();
    const esperado = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 7);
    const iso = [
      esperado.getFullYear(),
      String(esperado.getMonth() + 1).padStart(2, '0'),
      String(esperado.getDate()).padStart(2, '0')
    ].join('-');

    component.elegirDias('7');

    expect(emitido).toEqual([iso]);
  });

  it('limpia la fecha cuando no se necesita', () => {
    const emitido: string[] = [];
    component.valueChange.subscribe(fecha => emitido.push(fecha));
    component.value = '2030-01-15';
    component.ngOnChanges({ value: {} as never });

    expect(component.fechaSeleccionada).toBe('2030-01-15');

    component.limpiar();

    expect(emitido).toEqual(['']);
  });

  it('permite días pasados cuando se pide', () => {
    component.permitirPasados = true;
    component.toggle();
    component.mesAnterior();
    component.elegirDia(component.dias.find(d => d.numero === 1)!);
    expect(component.dias.some(d => d.numero > 0 && d.pasado)).toBeFalse();
  });

  it('deshabilita los días pasados', () => {
    component.toggle();
    fixture.detectChanges();

    const pasados = Array.from(fixture.nativeElement.querySelectorAll('.fecha-picker__dia')) as HTMLButtonElement[];
    const diasPasados = pasados.filter(boton => boton.disabled && boton.textContent.trim());
    const hoy = new Date();
    const esperados = hoy.getDate() - 1;

    expect(diasPasados.length).toBe(esperados >= 0 ? esperados : 0);
  });
});
