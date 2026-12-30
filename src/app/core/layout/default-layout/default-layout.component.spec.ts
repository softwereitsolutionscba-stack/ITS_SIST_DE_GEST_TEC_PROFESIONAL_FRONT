import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { AuthService } from '../../services/auth.service';
import { CambiosSinGuardarService } from '../../ui/cambios-sin-guardar';
import { ConfirmacionService } from '../../ui/confirmacion.service';
import { APP_PIE, APP_VERSION_LABEL } from '../../version';
import { DefaultLayoutComponent } from './default-layout.component';

describe('DefaultLayoutComponent', () => {
  let component: DefaultLayoutComponent;
  let fixture: ComponentFixture<DefaultLayoutComponent>;

  beforeEach(async () => {
    localStorage.removeItem('st_logo_empresa');
    localStorage.removeItem('st_avisos_reportes_config');
    await TestBed.configureTestingModule({
      declarations: [DefaultLayoutComponent],
      imports: [RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(DefaultLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('muestra la identidad institucional y el contacto por WhatsApp en el header', () => {
    const empresa = fixture.nativeElement.querySelector('.header-contacto__empresa') as HTMLElement;
    const contacto = fixture.nativeElement.querySelector('.header-contacto__link') as HTMLAnchorElement;

    expect(empresa.textContent).toContain('Soluciones integrales en informática');
    expect(empresa.textContent).toContain('Productos de software a medida');
    expect(contacto.textContent).toContain('351-7889788');
    expect(contacto.querySelector('.fa-whatsapp')).toBeTruthy();
    expect(contacto.href).toContain('wa.me/5493517889788');
  });

  it('muestra solo «Sistema de gestión técnica» debajo de IT Solutions en la barra lateral', () => {
    const sub = fixture.nativeElement.querySelector('.brand-sub') as HTMLElement;
    expect(sub.textContent?.trim()).toBe('Sistema de gestión técnica');
    expect(sub.querySelector('.brand-sub__detail')).toBeNull();
  });

  it('resalta IT con el verde del sistema y agranda el nombre y el subtítulo de la marca', () => {
    const it = fixture.nativeElement.querySelector('.brand-name__it') as HTMLElement;
    const nombre = fixture.nativeElement.querySelector('.brand-name') as HTMLElement;
    const sub = fixture.nativeElement.querySelector('.brand-sub') as HTMLElement;

    expect(it.textContent?.trim()).toBe('it');
    expect(getComputedStyle(it).color).toBe('rgb(0, 104, 95)');
    expect(parseFloat(getComputedStyle(nombre).fontSize)).toBe(27);
    expect(parseFloat(getComputedStyle(sub).fontSize)).toBe(15);
    expect(nombre.textContent?.replace(/\s+/g, '')).toBe('itSolutionsSoftware');
  });

  it('muestra la Papelera solo a los administradores', () => {
    const rol = spyOn(TestBed.inject(AuthService), 'getCurrentUserRole').and.returnValue('Administrador');
    const nombres = () => component.navItemsFiltrados.map(i => i.name);
    expect(nombres()).toContain('Papelera');
    rol.and.returnValue('Recepcionista');
    expect(nombres()).not.toContain('Papelera');
  });

  it('muestra el logo de la empresa contratante en el encabezado', () => {
    localStorage.setItem('st_logo_empresa', JSON.stringify({
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      nombre: 'marca.png',
      tipo: 'image/png',
      actualizadoEn: '2026-11-29T10:00:00.000Z',
    }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.brand-logo')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.user-logo')).toBeTruthy();
  });

  it('ubica «Ayuda» justo arriba de «Cerrar sesión» en el menú lateral', () => {
    const footer = fixture.nativeElement.querySelector('.app-nav-footer') as HTMLElement;
    const labels = Array.from(footer.querySelectorAll('.nav-label'))
      .map(label => (label.textContent ?? '').trim());

    const ayuda = labels.findIndex(label => label.startsWith('Ayuda'));
    const mesa = labels.indexOf('Mesa de ayuda');
    const cerrar = labels.indexOf('Cerrar sesión');

    expect(ayuda).toBe(cerrar - 1);
    expect(mesa).toBe(ayuda - 1);
    expect((fixture.nativeElement.querySelector('.app-nav-menu') as HTMLElement).textContent)
      .not.toContain('Mesa de ayuda');
  });

  it('muestra «Cerrar sesión» con texto e icono rojos en el menú lateral', () => {
    const logout = fixture.nativeElement.querySelector('.nav-item--logout') as HTMLElement;
    const icono = logout.querySelector('.material-symbols-outlined') as HTMLElement;

    expect(logout.textContent).toContain('Cerrar sesión');
    expect(getComputedStyle(logout).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(logout).color).toBe('rgb(239, 68, 68)');
    expect(getComputedStyle(icono).color).toBe('rgb(239, 68, 68)');
  });

  it('muestra la versión del sistema al lado de Ayuda y en el pie', () => {
    const footer = fixture.nativeElement.querySelector('.app-nav-footer') as HTMLElement;
    const version = footer.querySelector('.nav-version') as HTMLElement;
    const pie = fixture.nativeElement.querySelector('.app-footer') as HTMLElement;

    expect(version.textContent?.trim()).toBe(APP_VERSION_LABEL);
    expect(version.parentElement?.textContent).toContain('Ayuda');
    expect(pie.textContent).toContain(APP_VERSION_LABEL);
  });

  it('identifica al sistema como IT Solutions - Softwere en el pie', () => {
    const pie = fixture.nativeElement.querySelector('.app-footer') as HTMLElement;
    expect(pie.textContent).toContain(APP_PIE);
  });

  it('muestra «Cerrar sesión» como botón rojo en el menú del usuario', () => {
    component.userMenuOpen = true;
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('.user-menu-item--logout') as HTMLButtonElement;
    const icono = boton.querySelector('.material-symbols-outlined') as HTMLElement;

    expect(boton.textContent).toContain('Cerrar sesión');
    expect(getComputedStyle(boton).backgroundColor).toBe('rgb(239, 68, 68)');
    expect(getComputedStyle(boton).color).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(icono).color).toBe('rgb(255, 255, 255)');
  });

  it('no ofrece control de modo oscuro en la barra superior', () => {
    expect(fixture.nativeElement.querySelector('.header-icon-btn--tema')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Modo oscuro');
  });

  it('pone la campanita en verde del sistema cuando hay notificaciones y conserva el badge', () => {
    component.notificaciones = [{
      id: 'prueba-1',
      titulo: 'Notificación de prueba',
      detalle: 'Detalle de prueba',
      canal: 'Sistema' as any,
      nivel: 'info',
      ruta: '/'
    }];
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('.notif-wrap .header-icon-btn') as HTMLButtonElement;
    const badge = boton.querySelector('.notif-badge') as HTMLElement;

    expect(boton.classList.contains('header-icon-btn--con-notif')).toBeTrue();
    expect(getComputedStyle(boton).color).toBe('rgb(0, 104, 95)');
    expect(badge.textContent?.trim()).toBe('1');
    expect(getComputedStyle(badge).backgroundColor).toBe('rgb(220, 38, 38)');
  });

  it('cierra el panel de notificaciones al hacer clic fuera de la campana', () => {
    const boton = fixture.nativeElement.querySelector('.notif-wrap .header-icon-btn') as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();

    expect(component.notifPanelOpen).toBeTrue();
    expect(fixture.nativeElement.querySelector('.notif-panel')).toBeTruthy();

    const sidebar = fixture.nativeElement.querySelector('.app-nav') as HTMLElement;
    sidebar.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(component.notifPanelOpen).toBeFalse();
    expect(fixture.nativeElement.querySelector('.notif-panel')).toBeNull();
  });

  it('avisa antes de cerrar sesión si hay cambios sin guardar', async () => {
    const auth = spyOn(TestBed.inject(AuthService), 'logout');
    const confirmar = spyOn(TestBed.inject(ConfirmacionService), 'preguntar').and.resolveTo(false);
    TestBed.inject(CambiosSinGuardarService).registrar({ tieneCambiosSinGuardar: () => true });

    await component.logout();
    expect(auth).not.toHaveBeenCalled();

    confirmar.and.resolveTo(true);
    await component.logout();
    expect(auth).toHaveBeenCalled();
  });
});
