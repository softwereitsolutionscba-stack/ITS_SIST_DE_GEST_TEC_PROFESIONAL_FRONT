import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { MENSAJES_PROFESIONALES } from '../../services/configuracion-notificaciones.service';
import { ConfiguracionComponent } from './configuracion.component';

describe('ConfiguracionComponent', () => {
  let component: ConfiguracionComponent;
  let fixture: ComponentFixture<ConfiguracionComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ConfiguracionComponent],
      providers: [provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(ConfiguracionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('carga el día por defecto como única opción activa', () => {
    expect(component.diasSeleccionados).toEqual([30]);
    expect(component.opcionesDias).toEqual([7, 15, 30, 45, 60, 90]);
    expect(component.diasPorDefecto).toBe(30);
  });

  it('unifica el día disponible y el día por defecto con un solo cambio', () => {
    component.onDiaUnicoChange(45);

    expect(component.dias).toEqual([45]);
    expect(component.diasPorDefecto).toBe(45);
  });

  it('muestra un único desplegable profesional enmarcado', () => {
    const frame = fixture.nativeElement.querySelector('.config-select-frame');

    expect(frame.querySelector('select.select-moderno')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#porDefecto')).toBeNull();
    expect(fixture.nativeElement.querySelector('.dias-dropdown')).toBeNull();
  });

  it('guarda el día elegido como disponible y por defecto', async () => {
    component.onDiaUnicoChange(90);
    await component.guardar();

    const config = JSON.parse(localStorage.getItem('st_config_presupuesto') ?? '{}');
    expect(config.dias).toEqual([90]);
    expect(config.diasPorDefecto).toBe(90);
  });

  it('ofrece días desplegables en los recordatorios', () => {
    const regla = component.reglas.find(r => r.clave === 'presupuestoVencido')!;
    const opciones = component.opcionesParametro(regla);

    expect(opciones).toContain(30);
    expect(opciones).toContain(7);
    expect(opciones).toEqual([...opciones].sort((a, b) => a - b));
  });

  it('guarda el día elegido en el desplegable', async () => {
    component.onDiaUnicoChange(90);
    await component.guardar();

    const guardado = JSON.parse(localStorage.getItem('st_config_presupuesto') ?? '{}');
    expect(guardado.dias).toEqual([90]);
    expect(guardado.diasPorDefecto).toBe(90);
    expect(component.mensaje).toBe('Configuración guardada correctamente.');
  });

  it('muestra mensajes profesionales con los datos importantes bloqueados', () => {
    expect(component.reglas.every(r => r.valor.mensaje === MENSAJES_PROFESIONALES[r.clave])).toBeTrue();
    expect(fixture.nativeElement.querySelector('.notif-mensaje textarea')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.notif-mensaje__variable').length).toBeGreaterThan(0);

    const partes = component.partesMensaje(MENSAJES_PROFESIONALES.ordenUrgente);
    expect(partes.some(p => p.variable && p.texto === '{nro}')).toBeTrue();
    expect(partes.some(p => p.variable && p.texto === '{cliente}')).toBeTrue();
  });

  it('guarda el mensaje profesional aunque hubiera uno personalizado antes', async () => {
    localStorage.setItem('st_config_notificaciones', JSON.stringify({
      avisoCliente: { habilitada: true, canal: 'Email', mensaje: 'Mensaje viejo editable' }
    }));
    component.ngOnInit();

    await component.guardarNotificaciones();

    const guardado = JSON.parse(localStorage.getItem('st_config_notificaciones') ?? '{}');
    expect(guardado.avisoCliente.mensaje).toBe(MENSAJES_PROFESIONALES.avisoCliente);
  });

  it('muestra la opción de cargar el logo solo con licencia final', () => {
    expect(fixture.nativeElement.querySelector('.config-card--logo')).toBeNull();

    localStorage.setItem('st_licencia_desarrollo', JSON.stringify({ modalidad: 'final' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.config-card--logo')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.logo-input')).toBeTruthy();
  });

  it('carga, guarda y quita el logo de la empresa contratante', async () => {
    const archivo = new File([new Uint8Array([137, 80, 78, 71])], 'marca.png', { type: 'image/png' });
    const input = { files: [archivo], value: 'marca.png' } as unknown as HTMLInputElement;
    await component.onLogoSeleccionado({ target: input } as unknown as Event);

    expect(component.logoPendiente?.nombre).toBe('marca.png');
    expect(component.logoVistaPrevia).toContain('data:image/png;base64,');

    await component.guardarLogo();

    expect(component.logoActual?.nombre).toBe('marca.png');
    expect(JSON.parse(localStorage.getItem('st_logo_empresa') ?? '{}').nombre).toBe('marca.png');

    await component.quitarLogo();

    expect(component.logoVistaPrevia).toBeNull();
    expect(localStorage.getItem('st_logo_empresa')).toBeNull();
  });

  it('rechaza un logo que no sea PNG o JPG', async () => {
    const archivo = new File(['<svg></svg>'], 'marca.svg', { type: 'image/svg+xml' });
    const input = { files: [archivo], value: 'marca.svg' } as unknown as HTMLInputElement;
    await component.onLogoSeleccionado({ target: input } as unknown as Event);

    expect(component.logoError).toBeTrue();
    expect(component.logoMensaje).toBe('El logo debe ser una imagen PNG o JPG.');
    expect(component.logoPendiente).toBeNull();
  });

  it('guarda y quita el nombre de la empresa contratante con licencia final', async () => {
    localStorage.setItem('st_licencia_desarrollo', JSON.stringify({ modalidad: 'final' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#nombreEmpresa')).toBeTruthy();

    component.nombreEmpresa = '  It Solutions  ';
    await component.guardarNombreEmpresa();

    expect(component.nombreEmpresa).toBe('It Solutions');
    expect(localStorage.getItem('st_nombre_empresa')).toBe('It Solutions');

    await component.quitarNombreEmpresa();

    expect(component.nombreEmpresa).toBe('');
    expect(localStorage.getItem('st_nombre_empresa')).toBeNull();
  });

  it('rechaza un nombre de empresa vacío', async () => {
    component.nombreEmpresa = '   ';
    await component.guardarNombreEmpresa();

    expect(component.nombreError).toBeTrue();
    expect(component.nombreMensaje).toBe('Ingresá el nombre de la empresa.');
    expect(localStorage.getItem('st_nombre_empresa')).toBeNull();
  });
});
