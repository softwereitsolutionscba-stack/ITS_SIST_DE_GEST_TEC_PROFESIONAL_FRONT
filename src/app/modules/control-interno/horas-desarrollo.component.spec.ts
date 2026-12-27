import { AvisosService } from '../../core/ui/avisos.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AuthService } from '../../core/services/auth.service';
import { HorasDesarrolloComponent } from './horas-desarrollo.component';
import { HorasDesarrolloService } from './horas-desarrollo.service';

describe('HorasDesarrolloComponent', () => {
  let component: HorasDesarrolloComponent;
  let fixture: ComponentFixture<HorasDesarrolloComponent>;
  let servicio: HorasDesarrolloService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HorasDesarrolloComponent, RouterTestingModule],
    }).compileComponents();

    const auth = TestBed.inject(AuthService);
    auth.setSession('Administrador', 'Administrador', 1);
    servicio = TestBed.inject(HorasDesarrolloService);

    fixture = TestBed.createComponent(HorasDesarrolloComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('muestra el registro histórico y el estado de la licencia demo', () => {
    expect(component.registros.length).toBe(1);
    expect(component.registros[0].cargaHistorica).toBeTrue();
    expect(component.licencia.modalidad).toBe('demo');
    expect(component.licenciaVigente).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('Registro de horas de desarrollo');
    expect(fixture.nativeElement.textContent).toContain('Valor estimativo');
  });

  it('guarda una carga manual y la muestra en el historial', async () => {
    component.formulario.proyecto = 'Proyecto de prueba';
    component.formulario.modulo = 'Módulo de prueba';
    component.formulario.descripcion = 'Desarrollo del módulo';
    component.formulario.horaInicio = '09:00';
    component.formulario.horaFin = '11:30';
    component.formulario.horas = 2;
    component.formulario.minutos = 30;
    component.calcularDesdeHorarios();
    await component.guardar();
    fixture.detectChanges();

    expect(TestBed.inject(AvisosService).avisos().at(-1)?.tipo).toBe('success');
    expect(component.registros.length).toBe(2);
    expect(component.totalDuracion).toBe('2 h 30 min');
    expect(fixture.nativeElement.textContent).toContain('Proyecto de prueba');
  });

  it('inicia, pausa y finaliza una tarea con el cronómetro', async () => {
    component.formulario.proyecto = 'Tarea cronometrada';
    component.formulario.modulo = 'Pruebas generales del sistema';
    component.formulario.descripcion = 'Pruebas finales';
    await component.iniciarTarea('pruebas');
    fixture.detectChanges();

    expect(component.cronometroActivo?.estado).toBe('En curso');
    expect(servicio.getCronometroActivo()).toBeTruthy();

    await component.pausar();
    expect(component.cronometroActivo?.cronometroPausado).toBeTrue();
    await component.reanudar();
    expect(component.cronometroActivo?.cronometroPausado).toBeFalse();

    await component.finalizar();
    expect(component.cronometroActivo).toBeUndefined();
    expect(component.modoEdicion).toBeTrue();
    expect(component.formulario.estado).toBe('Finalizado');
  });

  it('activa la licencia final y guarda el valor de referencia', async () => {
    component.seccion = 'licencia';
    fixture.detectChanges();

    component.usuarioActivacion = 'cliente-demo';
    component.contrasenaActivacion = 'DemoFinal2026!';
    await component.activarLicencia();
    expect(component.licencia.modalidad).toBe('final');

    component.valorHora = 45000;
    await component.guardarConfiguracion();
    fixture.detectChanges();
    expect(component.estimado).toBe(0);
    expect(servicio.getConfiguracion()).toEqual({ valorHora: 45000, moneda: 'ARS' });
    expect(fixture.nativeElement.textContent).toContain('Sin vencimiento');
  });
});
