import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AuthService } from './auth.service';

describe('AuthService - permisos de sesión', () => {
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [RouterTestingModule] });
    service = TestBed.inject(AuthService);
  });

  afterEach(() => localStorage.clear());

  it('guarda los permisos del usuario al iniciar sesión', () => {
    service.setSession('Ana', 'Recepcionista', 2, undefined, ['ordenes', 'clientes-y-empresas']);

    expect(service.getPermisos()).toEqual(['ordenes', 'clientes-y-empresas', 'avisosReportes']);
    expect(service.tienePermiso('clientes-y-empresas')).toBeTrue();
    expect(service.tienePermiso('configuracion')).toBeFalse();
    expect(service.moduloInicialUrl()).toBe('/ordenes');
  });

  it('filtra el menú por permisos y deja pasar las rutas sin permiso', () => {
    service.setSession('Técnico', 'Técnico Externo', 3, undefined, ['ordenes']);

    expect(service.tienePermisoUrl('/ordenes')).toBeTrue();
    expect(service.tienePermisoUrl('/presupuestos')).toBeFalse();
    expect(service.tienePermisoUrl('/ayuda')).toBeTrue();
  });

  it('usa los permisos del rol cuando la sesión es antigua', () => {
    localStorage.setItem('soporte_session', 'true');
    localStorage.setItem('soporte_rol', 'Técnico Interno');

    expect(service.getPermisos()).toEqual(['dashboard', 'ordenes', 'presupuestos', 'avisosReportes']);
    expect(service.tienePermiso('presupuestos')).toBeTrue();
    expect(service.tienePermiso('clientes-y-empresas')).toBeFalse();
  });

  it('el administrador siempre conserva todos los permisos', () => {
    service.setSession('Admin', 'Administrador', 1, undefined, ['ordenes']);

    expect(service.tienePermiso('configuracion')).toBeTrue();
    expect(service.tienePermiso('usuarios')).toBeTrue();
    expect(service.moduloInicialUrl()).toBe('/dashboard');
  });

  it('limpia los permisos al cerrar sesión', () => {
    service.setSession('Ana', 'Recepcionista', 2, undefined, ['ordenes']);
    service.logout();

    expect(localStorage.getItem('soporte_permisos')).toBeNull();
  });
});
