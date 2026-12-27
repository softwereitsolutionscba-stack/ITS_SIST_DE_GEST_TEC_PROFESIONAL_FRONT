import { TestBed } from '@angular/core/testing';
import { PERMISOS, permisoDeUrl, permisosPorRol, urlInicial } from './permisos.model';
import { navItems } from '../../_nav';
import { UsuariosLocal } from '../../../testing/usuarios.local';
import { UsuariosService } from './usuarios.service';

describe('Permisos por rol', () => {
  it('define los módulos habilitados sugeridos para cada rol', () => {
    expect(permisosPorRol('Administrador').length).toBe(PERMISOS.length);
    expect(permisosPorRol('Recepcionista')).toEqual([
      'dashboard', 'ordenes', 'presupuestos', 'clientes-y-empresas', 'tercerizados', 'avisosReportes'
    ]);
    expect(permisosPorRol('Técnico Interno')).toEqual(['dashboard', 'ordenes', 'presupuestos', 'avisosReportes']);
    expect(permisosPorRol('Técnico Externo')).toEqual(['ordenes', 'avisosReportes']);
  });

  it('relaciona las rutas del menú con su permiso', () => {
    expect(permisoDeUrl('/presupuestos')).toBe('presupuestos');
    expect(permisoDeUrl('/ayuda')).toBeNull();
    expect(urlInicial(permisosPorRol('Técnico Externo'))).toBe('/ordenes');
    expect(urlInicial(permisosPorRol('Administrador'))).toBe('/dashboard');
  });

  it('muestra un único elemento de menú llamado mesa de ayuda soporte', () => {
    const items = navItems.filter(item => item.url === '/avisos-reportes' || item.url === '/mesa-de-ayuda-soporte');

    expect(items.length).toBe(1);
    expect(items[0].name).toBe('mesa de ayuda soporte');
    expect(PERMISOS.find(p => p.key === 'avisosReportes')?.label).toBe('mesa de ayuda soporte');
  });

  it('reserva horas y licencia dentro de mesa de ayuda soporte para el administrador', () => {
    expect(permisoDeUrl('/avisos-reportes?seccion=horas')).toBe('controlInterno');
    expect(permisosPorRol('Administrador')).toContain('controlInterno');
    for (const rol of ['Recepcionista', 'Técnico Interno', 'Técnico Externo'] as const) {
      expect(permisosPorRol(rol)).not.toContain('controlInterno');
    }
  });

  it('permite crear avisos y reportes a todos los roles activos', () => {
    expect(permisoDeUrl('/avisos-reportes')).toBe('avisosReportes');
    expect(permisosPorRol('Administrador')).toContain('avisosReportes');
    for (const rol of ['Recepcionista', 'Técnico Interno', 'Técnico Externo'] as const) {
      expect(permisosPorRol(rol)).toContain('avisosReportes');
    }
  });

  describe('UsuariosService', () => {
    let service: UsuariosService;

    beforeEach(() => {
      localStorage.clear();
      TestBed.configureTestingModule({});
      service = TestBed.inject(UsuariosService);
    });

    afterEach(() => localStorage.clear());

    it('guarda los permisos sugeridos al crear un usuario', async () => {
      const creado = await service.create({
        nombre: 'Ana',
        nombreUsuario: 'ana',
        rol: 'Recepcionista',
        activo: true
      });

      expect(creado.permisos).toEqual(permisosPorRol('Recepcionista'));
    });

    it('respeta los permisos elegidos al actualizar un usuario', async () => {
      const creado = await service.create({
        nombre: 'Luis',
        nombreUsuario: 'luis',
        rol: 'Técnico Interno',
        activo: true
      });

      await service.update(creado.id, {
        nombre: 'Luis',
        nombreUsuario: 'luis',
        rol: 'Técnico Interno',
        permisos: ['ordenes'],
        activo: true
      });

      expect(service.getAll().find(u => u.id === creado.id)?.permisos).toEqual(['ordenes']);
    });

    it('garantiza que el administrador tenga todos los permisos', () => {
      localStorage.setItem('st_usuarios', JSON.stringify([{
        id: 1,
        nombreUsuario: 'admin',
        nombre: 'Administrador',
        password: 'admin123',
        rol: 'Administrador',
        activo: true,
        permisos: ['ordenes']
      }]));

      const reparado = new UsuariosLocal();

      expect(reparado.getAll()[0].permisos?.length).toBe(PERMISOS.length);
    });
  });
});
