import { AuthService } from './auth.service';
import { ConfiguracionNotificacionesService } from './configuracion-notificaciones.service';
import { NotificacionesService } from './notificaciones.service';
import { AvisosReportesService } from '../../modules/avisos-reportes/avisos-reportes.service';
import { TecnicosService } from '../../modules/tecnicos/tecnicos.service';
import { UsuariosService } from '../../modules/usuarios/usuarios.service';
import { PresupuestosService } from '../../modules/presupuestos/presupuestos.service';
import { AlmacenLocal } from '../../../testing/almacen.local';
import { AvisosReportesLocal } from '../../../testing/avisos-reportes.local';
import { UsuariosLocal } from '../../../testing/usuarios.local';
import { WorkOrder, WorkOrderService } from '../../modules/work-order/work-order.service';

describe('Notificaciones del taller', () => {
  let configService: ConfiguracionNotificacionesService;
  let service: NotificacionesService;
  let avisosReportesService: AvisosReportesService;

  const hace = (dias: number): string => new Date(Date.now() - dias * 86400000).toISOString();

  const ordenListaParaRetirar = (fecha: string): WorkOrder => ({
    id: 101,
    nro: 7,
    estado: 'Lista para entregar',
    fecha: '26/11/2026',
    nombre: 'Ana Torres',
    apellido: 'Ruiz',
    telefono: '3510000000',
    tipoEquipo: 'Celular',
    marca: 'Samsung',
    modelo: 'A56',
    falla: 'Pantalla rota',
    historial: [{ fecha, usuario: 'admin', de: 'En Reparación Interna', a: 'Lista para entregar' }]
  });

  const fakeAuth = {
    getCurrentUser: () => 'admin',
    getCurrentUserId: () => 1,
    getCurrentUserRole: () => 'Administrador',
    tienePermiso: () => true,
  } as unknown as AuthService;

  const limpiarComunicaciones = () => [
    'st_avisos_reportes_avisos',
    'st_avisos_reportes_reportes',
    'st_avisos_reportes_notificaciones',
    'st_avisos_reportes_areas',
    'st_avisos_reportes_responsables',
    'st_avisos_reportes_actualizaciones',
    'st_avisos_reportes_config',
  ].forEach(key => localStorage.removeItem(key));

  beforeEach(() => {
    localStorage.removeItem('work_orders');
    localStorage.removeItem('st_presupuestos');
    localStorage.removeItem('st_config_notificaciones');
    limpiarComunicaciones();

    const almacen = new AlmacenLocal();
    configService = new ConfiguracionNotificacionesService(almacen);
    avisosReportesService = new AvisosReportesLocal(
      fakeAuth, new UsuariosLocal() as unknown as UsuariosService, new TecnicosService(almacen)) as unknown as AvisosReportesService;
    service = new NotificacionesService(
      new WorkOrderService(almacen),
      new PresupuestosService(almacen),
      configService,
      fakeAuth,
      avisosReportesService
    );
  });

  afterEach(() => {
    localStorage.removeItem('work_orders');
    localStorage.removeItem('st_presupuestos');
    localStorage.removeItem('st_config_notificaciones');
    limpiarComunicaciones();
  });

  it('aplica los valores por defecto cuando no hay configuración guardada', () => {
    const config = configService.get();
    expect(config.avisoCliente.habilitada).toBeTrue();
    expect(config.envioPresupuesto.canal).toBe('WhatsApp');
    expect(config.recordatorioRetiro.parametro).toBe(30);
    expect(config.ordenUrgente.habilitada).toBeFalse();
  });

  it('guarda y restablece la configuración de las reglas', async () => {
    const base = configService.get();
    await configService.guardar({
      ...base,
      avisoCliente: { habilitada: false, canal: 'Email', mensaje: 'Aviso personalizado' }
    });

    expect(configService.get().avisoCliente).toEqual(jasmine.objectContaining({
      habilitada: false,
      canal: 'Email',
      mensaje: 'Aviso personalizado'
    }));

    await configService.restablecer();
    expect(configService.get().avisoCliente.habilitada).toBeTrue();
    expect(localStorage.getItem('st_config_notificaciones')).toBeNull();
  });

  it('respeta el mínimo de días configurable para el recordatorio de retiro', async () => {
    localStorage.setItem('work_orders', JSON.stringify([ordenListaParaRetirar(hace(20))]));
    const base = configService.get();
    await configService.guardar({
      ...base,
      recordatorioRetiro: { ...base.recordatorioRetiro, parametro: 15 }
    });

    expect(service.getAlertas().length).toBe(1);
    expect(service.getNotificaciones().some(n => n.id === 'retiro-101')).toBeTrue();
  });

  it('no muestra los avisos cuyas reglas están deshabilitadas', async () => {
    localStorage.setItem('work_orders', JSON.stringify([ordenListaParaRetirar(hace(40))]));
    const base = configService.get();
    await configService.guardar({
      ...base,
      recordatorioRetiro: { ...base.recordatorioRetiro, habilitada: false },
      equipoListo: { ...base.equipoListo, habilitada: false }
    });

    expect(service.getAlertas().length).toBe(0);
    expect(service.getNotificaciones().length).toBe(0);
  });

  it('interpola cliente, equipo y días en el mensaje configurado', async () => {
    localStorage.setItem('work_orders', JSON.stringify([ordenListaParaRetirar(hace(40))]));
    const base = configService.get();
    await configService.guardar({
      ...base,
      recordatorioRetiro: {
        ...base.recordatorioRetiro,
        mensaje: '{cliente} dejó su {equipo} hace {dias} días (orden #{nro}).'
      }
    });

    const notificacion = service.getNotificaciones().find(n => n.id === 'retiro-101');
    expect(notificacion?.detalle).toBe(
      'Ana Torres Ruiz dejó su Celular Samsung A56 hace 40 días (orden #7).'
    );
  });

  it('integra avisos persistentes y los marca como leídos sin borrarlos', async () => {
    const aviso = await avisosReportesService.crearAviso({
      titulo: 'Compra de cartucho',
      descripcion: 'Solicito comprar un cartucho para la impresora del sector técnico.',
      destinatarios: [{ tipo: 'usuario', id: 'user-1', nombre: 'Administrador' }],
      prioridad: 'Normal'
    });

    const notificacion = service.getNotificaciones().find(n => n.comunicacionId === aviso.id);
    expect(notificacion).toBeDefined();
    expect(notificacion?.titulo).toBe('AVISO RECIBIDO');
    expect(notificacion?.detalle).toContain('Para: Administrador');

    await service.marcarLeidaSiCorresponde(notificacion!);
    expect(service.getNotificaciones().some(n => n.comunicacionId === aviso.id)).toBeFalse();
    expect(avisosReportesService.getNotificaciones('user-1').some(n => n.comunicacionId === aviso.id && n.leida)).toBeTrue();
    expect(avisosReportesService.obtenerPorId(aviso.id)?.numero).toBe('AVI-000001');
  });
});
