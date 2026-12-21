import { TestBed } from '@angular/core/testing';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  let service: UsuariosService;

  beforeEach(() => {
    localStorage.removeItem('st_usuarios');
    TestBed.configureTestingModule({});
    service = TestBed.inject(UsuariosService);
  });

  afterEach(() => localStorage.removeItem('st_usuarios'));

  it('siembra el administrador con las credenciales por defecto', () => {
    const admin = service.authenticate('admin', 'admin123');

    expect(admin).toBeTruthy();
    expect(admin?.rol).toBe('Administrador');
    expect(admin?.activo).toBeTrue();
  });

  it('repara un administrador con contraseña cambiada, inactivo o con otro rol', () => {
    localStorage.setItem('st_usuarios', JSON.stringify([{
      id: 9,
      nombreUsuario: 'admin',
      nombre: 'Otro',
      password: 'cambipada',
      rol: 'Recepcionista',
      activo: false
    }]));

    const reparado = new UsuariosService();
    const lista = reparado.getAll();

    expect(reparado.authenticate('admin', 'admin123')).toBeTruthy();
    expect(lista[0].activo).toBeTrue();
    expect(lista[0].rol).toBe('Administrador');
    expect(lista[0].password).toBe('admin123');
  });

  it('autentica el usuario aunque tenga espacios o mayúsculas', () => {
    expect(service.authenticate('  ADMIN  ', 'admin123')).toBeTruthy();
  });
});
