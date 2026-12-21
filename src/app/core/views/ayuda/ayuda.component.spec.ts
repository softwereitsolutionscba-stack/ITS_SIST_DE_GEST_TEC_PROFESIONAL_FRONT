import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  APP_MANUAL_SUBTITULO,
  APP_NOMBRE_VERSIONADO,
  APP_PIE,
  APP_VERSION
} from '../../version';
import { AyudaComponent } from './ayuda.component';

describe('AyudaComponent', () => {
  let component: AyudaComponent;
  let fixture: ComponentFixture<AyudaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [AyudaComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(AyudaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('explica dónde registrar las horas de actualizaciones y mejoras', () => {
    const seccion = fixture.nativeElement.querySelector('#sec-horas') as HTMLElement;

    expect(seccion).toBeTruthy();
    expect(seccion.textContent).toContain('horas trabajadas deben registrarse');
    expect(seccion.textContent).toContain('mesa de ayuda soporte → Registro de horas y licencia');
    expect(seccion.textContent).toContain('informe PDF interno');
    expect(seccion.textContent).toContain('no se muestra a los clientes');
  });

  it('deja el registro de horas en el índice y conserva Contacto sin preguntas frecuentes', () => {
    expect(component.toc.some(item => item.id === 'sec-horas' && item.label === '12. Registro de horas de desarrollo')).toBeTrue();
    expect(component.toc.some(item => item.id === 'sec-contacto' && item.label === 'Contacto')).toBeTrue();
    expect(component.toc.some(item => item.id === 'sec-faq')).toBeFalse();
    expect(fixture.nativeElement.querySelector('#sec-faq')).toBeNull();
    expect(fixture.nativeElement.querySelector('#sec-contacto')).toBeTruthy();
  });

  it('muestra la versión única del sistema en el manual', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(texto).toContain(`Versión ${APP_VERSION}`);
    expect(texto).toContain(APP_MANUAL_SUBTITULO);
    expect(texto).toContain(APP_NOMBRE_VERSIONADO);
    expect(texto).toContain(APP_PIE);

    const versionesVisibles: string[] = texto.match(/Versión\s+\d+\.\d+\.\d+/g) ?? [];
    versionesVisibles.forEach((version: string) => expect(version.trim()).toBe(`Versión ${APP_VERSION}`));
  });

  it('informa la autorización para pruebas y diagnóstico en Contacto', () => {
    const contacto = fixture.nativeElement.querySelector('#sec-contacto') as HTMLElement;

    expect(contacto.textContent).toContain('Autorización para pruebas y diagnóstico');
    expect(contacto.textContent).toContain('permisos de acceso oportunos');
    expect(contacto.textContent).toContain('confidencialidad de la información');
  });

  it('documenta el módulo único mesa de ayuda soporte sin usar «Crear mensaje»', () => {
    const seccion = fixture.nativeElement.querySelector('#sec-avisos-reportes') as HTMLElement;

    expect(seccion).toBeTruthy();
    expect(component.toc.some(item => item.id === 'sec-avisos-reportes' && item.label === '13. mesa de ayuda soporte')).toBeTrue();
    expect(seccion.textContent).toContain('módulo único reúne avisos');
    expect(seccion.textContent).toContain('Cómo crear un aviso o un reporte');
    expect(seccion.textContent).toContain('REP-000001');
    expect(seccion.textContent).toContain('notificaciones se guardan en el sistema');
    expect(seccion.textContent).toContain('observaciones internas');
    expect(seccion.textContent).toContain('envío automático está deshabilitado');
    expect(seccion.textContent).not.toContain('Crear mensaje');
    expect(seccion.textContent).not.toContain('Enviar mensaje');
  });

  it('documenta el remito de retiro y la actualización de cotización vencida', () => {
    const seccion = fixture.nativeElement.querySelector('h3#sec-ordenes-remito') as HTMLElement;

    expect(seccion).toBeTruthy();
    expect(component.toc.find(item => item.id === 'sec-ordenes')?.sub?.some(item =>
      item.id === 'sec-ordenes-remito' && item.label === '5.6 Remito de retiro')).toBeTrue();
    const texto = seccion.parentElement?.textContent ?? '';
    expect(texto).toContain('Lista para entregar');
    expect(texto).toContain('COMPROBANTE DE RETIRO');
    expect(texto).toContain('Actualizar cotización');
    expect(texto).toContain('30 días');
  });
});
