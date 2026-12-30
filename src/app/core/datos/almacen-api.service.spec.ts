import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { environment } from '../../../environments/environment';
import { responder } from '../../../testing/http';
import { AuthService } from '../services/auth.service';
import { CargaService } from '../ui/carga.service';
import { AlmacenApi } from './almacen-api.service';
import { apiInterceptor } from './api.interceptor';
import { ErrorApi } from './api.service';

describe('AlmacenApi', () => {
  let almacen: AlmacenApi;
  let auth: AuthService;
  const usuario = { id: 1, nombre: 'Ana', rol: 'Administrador' };
  const datos = (extra = {}) => ({ usuario, clientes: [], ordenes: [], ...extra });

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [RouterTestingModule.withRoutes([])],
      providers: [provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()]
    });
    almacen = TestBed.inject(AlmacenApi);
    auth = TestBed.inject(AuthService);
    spyOn(auth, 'logout').and.callFake(() => auth.limpiarSesion());
    auth.setToken('abc');
    const carga = almacen.asegurarDatos();
    await responder('GET', '/datos', datos());
    await carga;
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('refleja un alta recién cuando el servidor la confirma, y devuelve copias', async () => {
    const alta = almacen.crear<any>('clientes', { nombre: 'Juan' });
    expect(almacen.lista('clientes').length).toBe(0);
    await responder('POST', '/clientes', { id: 5, nombre: 'Juan' }, 201);
    await alta;

    almacen.lista<any>('clientes')[0].nombre = 'otro';
    expect(almacen.lista<any>('clientes')[0].nombre).toBe('Juan');
  });

  it('no cambia los datos si el servidor rechaza el guardado, e informa el motivo', async () => {
    const alta = expectAsync(almacen.crear('clientes', {})).toBeRejectedWith(new ErrorApi('Falta el nombre.', 400));
    await responder('POST', '/clientes', { error: 'Falta el nombre.' }, 400);
    await alta;
    expect(almacen.lista('clientes')).toEqual([]);
  });

  it('actualiza sin mostrar «Cargando...» ni cerrar la sesión, y dice si algo cambió', async () => {
    const empezar = spyOn(TestBed.inject(CargaService), 'empezar');
    let hubo = almacen.actualizarSinAviso();
    await responder('GET', '/datos', datos({ version: 2 }));
    expect(await hubo).toBeFalse();
    hubo = almacen.actualizarSinAviso();
    await responder('GET', '/datos', datos({ version: 3, clientes: [{ id: 1 }] }));
    expect(await hubo).toBeTrue();
    expect(almacen.lista('clientes').length).toBe(1);

    const falla = expectAsync(almacen.actualizarSinAviso()).toBeRejected();
    await responder('GET', '/datos', { error: 'Venció' }, 401);
    await falla;
    expect(auth.logout).not.toHaveBeenCalled();
    expect(empezar).not.toHaveBeenCalled();
  });

  it('un campo indefinido se envía como null para vaciarlo', async () => {
    const cambio = almacen.actualizar('ordenes', 3, { fechaEntrega: undefined, estado: 'Aceptada' });
    expect(await responder('PUT', '/ordenes/3', { id: 3 })).toEqual({ fechaEntrega: null, estado: 'Aceptada' });
    await cambio;
  });

  it('no vuelve a pedir datos recientes', async () => {
    await almacen.asegurarDatos();
    expect(almacen.lista('clientes')).toEqual([]);
  });

  it('descarta una carga iniciada antes de un guardado', async () => {
    const carga = almacen.cargar();
    const pedido = TestBed.inject(HttpTestingController).expectOne(environment.apiUrl + '/datos');
    const alta = almacen.crear('clientes', { nombre: 'Juan' });
    await responder('POST', '/clientes', { id: 5, nombre: 'Juan' }, 201);
    await alta;
    pedido.flush(datos());

    await responder('GET', '/datos', datos({ clientes: [{ id: 5, nombre: 'Juan' }] }));
    await carga;
    expect(almacen.lista('clientes').length).toBe(1);
  });

  it('envía el token y cierra la sesión si el servidor ya no la acepta', async () => {
    const pedido = expectAsync(almacen.cargar()).toBeRejected();
    const http = TestBed.inject(HttpTestingController).expectOne(environment.apiUrl + '/datos');
    expect(http.request.headers.get('Authorization')).toBe('Bearer abc');
    http.flush({ error: 'Sesión vencida' }, { status: 401, statusText: '401' });
    await pedido;
    expect(auth.isLoggedIn()).toBeFalse();
  });

  it('registrar un pago actualiza la orden en la copia local', async () => {
    almacen.datos.ordenes = [{ id: 7 }, { id: 8 }];
    const pago = { fecha: '2026-12-26', importe: 20000, medio: 'Efectivo' };
    const guardado = almacen.registrarPago<any>(7, pago);
    expect(await responder('POST', '/ordenes/7/pagos', { id: 7, pagos: [{ id: 'p1' }] })).toEqual(pago);
    await guardado;
    expect(almacen.lista<any>('ordenes')).toEqual([{ id: 7, pagos: [{ id: 'p1' }] }, { id: 8 }]);

    const quitado = almacen.quitarPago<any>(7, 'p1');
    await responder('DELETE', '/ordenes/7/pagos/p1', { id: 7, pagos: [] });
    await quitado;
    expect(almacen.lista<any>('ordenes')[0].pagos).toEqual([]);
  });
});
