import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { AlmacenApi } from '../../core/datos/almacen-api.service';
import { AuthService } from '../../core/services/auth.service';
import { responder } from '../../../testing/http';
import { UsuariosService } from '../usuarios/usuarios.service';
import { AvisosReportesService } from './avisos-reportes.service';

describe('AvisosReportesService (contrato con el servidor)', () => {
  let service: AvisosReportesService;
  let almacen: AlmacenApi;
  const vacia = { comunicaciones: [], notificaciones: [], areas: [], responsables: [], actualizaciones: [] };

  const iniciar = (rol: 'Administrador' | 'Recepcionista') => {
    TestBed.inject(AuthService).setSession('Ana', rol, 1);
    almacen = TestBed.inject(AlmacenApi);
    service = TestBed.inject(AvisosReportesService);
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [RouterTestingModule],
      providers: [
        provideHttpClientTesting(),
        { provide: AvisosReportesService, useClass: AvisosReportesService },
        { provide: UsuariosService, useClass: UsuariosService },
      ]
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  it('crea un reporte y actualiza la bandeja con lo que informa el servidor', async () => {
    iniciar('Recepcionista');
    const reporte = { id: 'rep-1', numero: 'REP-000001', tipo: 'Reporte', autorUid: 'user-1', destinatarios: [] };
    const alta = service.crearReporte({ titulo: 'T', descripcion: 'D', destinatarios: [], prioridad: 'Alta' });

    const enviado = await responder('POST', '/avisos-reportes', reporte, 201);
    await responder('GET', '/avisos-reportes/resumen', { ...vacia, comunicaciones: [reporte] });

    expect((await alta).numero).toBe('REP-000001');
    expect(enviado).toEqual(jasmine.objectContaining({ tipo: 'Reporte', titulo: 'T', prioridad: 'Alta' }));
    expect(service.getEnviados().length).toBe(1);
  });

  it('codifica el identificador de la notificación al marcarla como leída', async () => {
    iniciar('Recepcionista');
    const n = { id: 'avi-1::user-1', destinatarioUid: 'user-1', leida: false, prioridad: 'Normal', createdAt: '2026-01-01' };
    almacen.datos.mesa = { ...vacia, notificaciones: [n] } as any;
    expect(service.contarNoLeidas()).toBe(1);

    const marcado = service.marcarNotificacionLeida(n.id);
    await responder('POST', '/avisos-reportes/notificaciones/avi-1%3A%3Auser-1/leida', {});
    await responder('GET', '/avisos-reportes/resumen', { ...vacia, notificaciones: [{ ...n, leida: true }] });
    await marcado;

    expect(service.contarNoLeidas()).toBe(0);
  });

  it('sin permiso de administración no envía las acciones de gestión', async () => {
    iniciar('Recepcionista');
    expect(await service.guardarArea({ nombre: 'Nueva' })).toBeNull();
    await service.registrarSolucion('avi-1', 'Listo');
    await service.agregarObservacionInterna('avi-1', 'Interna');
  });
});
