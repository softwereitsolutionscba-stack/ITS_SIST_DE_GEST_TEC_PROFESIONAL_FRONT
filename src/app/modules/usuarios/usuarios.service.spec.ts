import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { AuthService } from '../../core/services/auth.service';
import { responder } from '../../../testing/http';
import { Usuario } from './usuario.model';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService (contrato con el servidor)', () => {
  let service: UsuariosService;
  let auth: AuthService;
  const ana: Usuario = { id: 2, nombreUsuario: 'ana', nombre: 'Ana', rol: 'Recepcionista', activo: true, permisos: ['ordenes'] };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      providers: [provideHttpClientTesting(), { provide: UsuariosService, useClass: UsuariosService }]
    });
    service = TestBed.inject(UsuariosService);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('abre la sesión con el token y carga los datos del usuario', async () => {
    const ingreso = service.iniciarSesion('ana', 'clave-larga');
    expect(await responder('POST', '/auth/login', { token: 'abc' })).toEqual({ nombreUsuario: 'ana', password: 'clave-larga' });
    await responder('GET', '/datos', { usuario: ana, usuarios: [ana] });
    await ingreso;

    expect(auth.isLoggedIn()).toBeTrue();
    expect(auth.getCurrentUser()).toBe('Ana');
    expect(service.getAll().length).toBe(1);
  });

  it('informa el motivo del servidor y no deja sesión si el ingreso falla', async () => {
    const ingreso = expectAsync(service.iniciarSesion('ana', 'mala')).toBeRejectedWithError('Usuario o contraseña incorrectos.');
    await responder('POST', '/auth/login', { error: 'Usuario o contraseña incorrectos.' }, 401);
    await ingreso;
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('al actualizar envía solo los campos editables y vacía los que se quitan', async () => {
    const cambio = service.update(2, { ...ana, loginAttempts: 2, email: undefined } as any);
    const enviado = await responder('PUT', '/usuarios/2', ana);
    await cambio;
    expect(enviado.email).toBeNull();
    expect('loginAttempts' in enviado).toBeFalse();
    expect('id' in enviado).toBeFalse();
  });
});
