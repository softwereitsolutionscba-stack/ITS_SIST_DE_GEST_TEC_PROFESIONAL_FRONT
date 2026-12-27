import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { EMPTY } from 'rxjs';
import { AvisosReportesComponent } from './avisos-reportes.component';
import { AvisosReportesService } from './avisos-reportes.service';

describe('AvisosReportesComponent', () => {
  let fixture: ComponentFixture<AvisosReportesComponent>;
  let component: AvisosReportesComponent;
  let service: AvisosReportesService;

  const KEYS = [
    'st_avisos_reportes_avisos',
    'st_avisos_reportes_reportes',
    'st_avisos_reportes_notificaciones',
    'st_avisos_reportes_areas',
    'st_avisos_reportes_responsables',
    'st_avisos_reportes_actualizaciones',
    'st_avisos_reportes_config',
    'st_nombre_empresa',
    'st_horas_desarrollo',
    'st_config_desarrollo',
    'st_cronometro_desarrollo',
    'st_licencia_desarrollo',
    'st_credencial_desarrollo',
    'st_usuarios',
    'st_tecnicos',
    'st_tecnico_especialidades',
    'soporte_session',
    'soporte_user',
    'soporte_rol',
    'soporte_uid',
    'soporte_permisos',
  ];

  const sesion = (rol: string, permisos: string[]) => {
    localStorage.setItem('soporte_session', 'true');
    localStorage.setItem('soporte_user', 'admin');
    localStorage.setItem('soporte_rol', rol);
    localStorage.setItem('soporte_uid', '1');
    localStorage.setItem('soporte_permisos', JSON.stringify(permisos));
  };

  beforeEach(async () => {
    KEYS.forEach(key => localStorage.removeItem(key));
    sesion('Administrador', ['avisosReportes', 'controlInterno']);

    await TestBed.configureTestingModule({
      imports: [AvisosReportesComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) }, queryParamMap: EMPTY } },
        { provide: Router, useValue: { navigate: () => {}, navigateByUrl: () => {} } },
      ]
    }).compileComponents();

    service = TestBed.inject(AvisosReportesService);
    fixture = TestBed.createComponent(AvisosReportesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => KEYS.forEach(key => localStorage.removeItem(key)));

  it('muestra el selector AVISO / REPORTE sin denominaciones de mensaje', () => {
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('mesa de ayuda soporte');
    expect(texto).toContain('AVISO');
    expect(texto).toContain('REPORTE');
    expect(texto).not.toContain('Crear mensaje');
    expect(texto).not.toContain('Enviar mensaje');
  });

  it('guarda un reporte con número único desde el formulario', async () => {
    component.tipoNuevo = 'Reporte';
    component.form.titulo = 'Error al guardar';
    component.form.descripcion = 'El sistema no guarda el presupuesto.';
    component.form.prioridad = 'Crítica';
    component.form.destinoTipo = 'administrador';
    component.form.destinoId = 'administrador';
    component.form.modulo = 'Presupuestos';
    component.form.tipoInconveniente = 'Error al guardar';
    await component.guardar();

    const reportes = service.getReportes();
    expect(reportes.length).toBe(1);
    expect(reportes[0].numero).toBe('REP-000001');
    expect(reportes[0].modulo).toBe('Presupuestos');
    expect(component.mensaje).toContain('REP-000001');
  });

  it('permite marcar la prioridad con el desplegable de las órdenes de trabajo', () => {
    component.tipoNuevo = 'Reporte';
    fixture.detectChanges();
    const disparador = fixture.nativeElement.querySelector('.prioridad-trigger') as HTMLButtonElement;

    expect(disparador.textContent).toContain('Normal');
    expect(disparador.classList.contains('prioridad--normal')).toBeTrue();

    disparador.click();
    fixture.detectChanges();
    const opciones = Array.from(fixture.nativeElement.querySelectorAll('.prioridad-option')) as HTMLButtonElement[];

    expect(opciones.length).toBe(4);
    expect(opciones.map(opcion => (opcion.querySelector('.prioridad-option__name') as HTMLElement).textContent.trim()))
      .toEqual(['Baja', 'Normal', 'Alta', 'Crítica']);

    opciones[3].click();
    fixture.detectChanges();

    expect(component.form.prioridad).toBe('Crítica');
    expect(disparador.classList.contains('prioridad--urgente')).toBeTrue();
    expect(fixture.nativeElement.querySelector('.prioridad-panel')).toBeNull();
  });

  it('muestra el área de soporte fija, sin archivos ni limpiar, y un único botón Guardar y enviar', () => {
    component.tipoNuevo = 'Reporte';
    fixture.detectChanges();
    const alta = fixture.nativeElement.querySelector('section') as HTMLElement;
    const texto = alta.textContent as string;
    const botones = Array.from(alta.querySelectorAll('.ar-actions button')) as HTMLElement[];

    expect(texto).toContain('Área de soporte: IT Solutions - Softwere');
    expect(texto).toContain('Detalle del aviso/reporte');
    expect(texto).toContain('Modalidad en la que ocurre el problema que describe');
    expect(texto).not.toContain('Área o sector de origen');
    expect(texto).not.toContain('Seleccionar destinatario');
    expect(texto).not.toContain('Área de destino');
    expect(texto).not.toContain('Archivos adjuntos');
    expect(texto).not.toContain('Limpiar');
    expect(texto).not.toContain('Fecha límite');
    expect(texto).toContain('Fecha y hora');
    expect(alta.querySelector('input[type="file"]')).toBeNull();
    expect(alta.querySelector('input[type="date"]')).toBeNull();
    expect(botones.length).toBe(1);
    expect(botones[0].textContent.replace(/\s+/g, ' ').trim()).toContain('Guardar y enviar');
    expect(botones[0].querySelector('.fa-whatsapp')).toBeTruthy();
  });

  it('prepara un reporte para WhatsApp de soporte con empresa, fecha, hora y prioridad', async () => {
    localStorage.setItem('st_nombre_empresa', 'Talleres del Sur');
    component.tipoNuevo = 'Reporte';
    component.form.titulo = 'Error al guardar';
    component.form.descripcion = 'El sistema no guarda el presupuesto.';
    component.form.prioridad = 'Crítica';
    component.form.destinoTipo = 'administrador';
    component.form.destinoId = 'administrador';
    component.form.modulo = 'Presupuestos';
    component.form.tipoInconveniente = 'Error al guardar';
    const abrir = spyOn(window, 'open').and.returnValue(null);

    await component.enviarPorWhatsApp();

    expect(service.getReportes().length).toBe(1);
    expect(abrir).toHaveBeenCalled();
    const url = abrir.calls.mostRecent().args[0] as string;
    expect(url).toContain('https://wa.me/5493517889788?text=');
    const texto = decodeURIComponent(url.split('?text=')[1]);
    expect(texto).toContain('SOPORTE TÉCNICO IT SOLUTIONS - SOFTWERE');
    expect(texto).toContain('DE: Talleres del Sur');
    expect(texto).toContain('REPORTE REP-000001');
    expect(texto).toContain('Registrado el');
    expect(texto).toContain('Prioridad: Crítica');
    expect(texto).toContain('Error al guardar');
    expect(texto).toContain('Detalle del aviso/reporte: El sistema no guarda el presupuesto.');
    expect(texto).toContain('Modalidad en la que ocurre el problema que describe: Presupuestos');
    expect(texto).toContain('Origen: Área de soporte: IT Solutions - Softwere');
    expect(texto).toContain('Destino: Área de soporte: IT Solutions - Softwere');
    const reporte = service.getReportes()[0];
    expect(reporte.createdAt).toBe(reporte.fechaLimite);
    expect(texto).toContain(`Registrado el ${new Intl.DateTimeFormat('es-AR', { weekday: 'long' }).format(new Date(reporte.createdAt))}`);
  });

  it('deja el historial de reportes visible después de guardar y enviar', async () => {
    component.tipoNuevo = 'Reporte';
    component.form.titulo = 'Falla de impresión';
    component.form.descripcion = 'La impresora no responde.';
    component.form.prioridad = 'Alta';
    component.form.modulo = 'Órdenes';
    component.form.tipoInconveniente = 'Falla de impresión';
    fixture.detectChanges();
    spyOn(window, 'open').and.returnValue(null);

    await component.enviarPorWhatsApp();
    fixture.detectChanges();

    expect(component.tab).toBe('historial');
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Historial de avisos y reportes');
    expect(texto).toContain('REP-000001');
    expect(texto).toContain('Falla de impresión');
    expect(texto).toContain('Fecha y hora:');
    expect(texto).toContain('no se borran al enviarlos por WhatsApp');
  });

  it('guarda y abre WhatsApp al pulsar Guardar y enviar', async () => {
    component.tipoNuevo = 'Reporte';
    component.form.titulo = 'Falla de impresión';
    component.form.descripcion = 'La impresora no responde.';
    component.form.prioridad = 'Alta';
    component.form.modulo = 'Órdenes';
    component.form.tipoInconveniente = 'Falla de impresión';
    fixture.detectChanges();
    const abrir = spyOn(window, 'open').and.returnValue(null);
    const boton = fixture.nativeElement.querySelector('.ar-actions button') as HTMLButtonElement;

    boton.click();
    await fixture.whenStable();

    expect(service.getReportes().length).toBe(1);
    expect(service.getReportes()[0].areaOrigenNombre).toBe('Área de soporte: IT Solutions - Softwere');
    expect(abrir).toHaveBeenCalled();
  });

  it('muestra el contenido de cada pestaña', () => {
    const contenido: [string, string][] = [
      ['Recibidos', 'dirigidos a vos'], ['Enviados', 'que cargaste'], ['Historial', 'Historial de avisos y reportes'],
      ['Notificaciones', 'Quedan guardadas'], ['panel de mesa de ayuda', 'Críticos abiertos'],
      ['Actualizaciones', 'Solución implementada'], ['Áreas y responsables', 'Nueva área'], ['Configuración', 'Guardar configuración'],
    ];
    const pestanas = Array.from(fixture.nativeElement.querySelectorAll('.ar-tabs button')) as HTMLButtonElement[];
    for (const [pestana, texto] of contenido) {
      pestanas.find(b => b.textContent!.trim() === pestana)!.click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('section').textContent).withContext(pestana).toContain(texto);
    }
  });

  it('abre el seguimiento desde el historial', async () => {
    component.form.titulo = 'Falta papel';
    component.form.descripcion = 'Comprar resmas.';
    await component.guardar();
    component.irA('historial');
    await component.verSeguimiento(component.listaBandeja[0]);
    fixture.detectChanges();

    const detalle = fixture.nativeElement.querySelector('#ar-seguimiento') as HTMLElement;
    expect(detalle.textContent).toContain('Falta papel');
    expect(detalle.textContent).toContain('Confirmar recepción');
    expect(detalle.textContent).toContain('Observaciones internas');
  });

  it('oculta el panel administrativo a un técnico sin permiso de control interno', () => {
    sesion('Técnico Interno', ['avisosReportes']);
    const tecnico = TestBed.createComponent(AvisosReportesComponent);
    tecnico.detectChanges();
    const texto = tecnico.nativeElement.textContent as string;

    expect(texto).not.toContain('panel de mesa de ayuda');
    expect(texto).not.toContain('Áreas y responsables');
    expect(texto).not.toContain('Registro de horas y licencia');
    expect(tecnico.nativeElement.querySelector('app-horas-desarrollo')).toBeNull();
    tecnico.destroy();
  });

  it('integra el registro de horas y licencia en el módulo único del administrador', () => {
    const texto = fixture.nativeElement.textContent as string;

    expect(texto).toContain('Registro de horas y licencia');

    component.cambiarTab('horas');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-horas-desarrollo')).toBeTruthy();
    expect(fixture.nativeElement.textContent as string).toContain('Registro de horas de desarrollo');
  });

  it('no expone modo oscuro ni control de tema en el módulo', () => {
    const wrap = fixture.nativeElement.querySelector('.ar-wrap') as HTMLElement;

    expect(wrap.classList.contains('tema-oscuro')).toBeFalse();
    expect(fixture.nativeElement.querySelector('.ar-header .ar-btn')).toBeNull();
    expect((service as any).guardarTema).toBeUndefined();
    expect(fixture.nativeElement.textContent as string).not.toContain('Modo oscuro');
  });
});
