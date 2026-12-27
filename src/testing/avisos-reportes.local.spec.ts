import { AuthService } from '../app/core/services/auth.service';
import { TecnicosService } from '../app/modules/tecnicos/tecnicos.service';
import { UsuariosService } from '../app/modules/usuarios/usuarios.service';
import { AlmacenLocal } from './almacen.local';
import { AvisosReportesLocal } from './avisos-reportes.local';
import { UsuariosLocal } from './usuarios.local';

describe('AvisosReportesLocal (doble de prueba)', () => {
  let service: AvisosReportesLocal;

  const KEYS = [
    'st_avisos_reportes_avisos',
    'st_avisos_reportes_reportes',
    'st_avisos_reportes_notificaciones',
    'st_avisos_reportes_areas',
    'st_avisos_reportes_responsables',
    'st_avisos_reportes_actualizaciones',
    'st_avisos_reportes_config',
    'st_usuarios',
    'st_tecnicos',
    'st_tecnico_especialidades',
  ];

  const fakeAuth = {
    getCurrentUser: () => 'admin',
    getCurrentUserId: () => 1,
    getCurrentUserRole: () => 'Administrador',
    tienePermiso: () => true,
  } as unknown as AuthService;

  const authSinPermisos = {
    getCurrentUser: () => 'tecnico',
    getCurrentUserId: () => 2,
    getCurrentUserRole: () => 'Técnico Interno',
    tienePermiso: () => false,
  } as unknown as AuthService;

  const crear = (auth: AuthService) => new AvisosReportesLocal(
    auth, new UsuariosLocal() as unknown as UsuariosService, new TecnicosService(new AlmacenLocal()));
  const nuevoServicio = () => crear(fakeAuth);

  beforeEach(() => {
    KEYS.forEach(key => localStorage.removeItem(key));
    service = nuevoServicio();
  });

  afterEach(() => KEYS.forEach(key => localStorage.removeItem(key)));

  it('siembra las áreas de trabajo configurables', () => {
    const nombres = service.getAreas().map(a => a.nombre);
    expect(nombres).toContain('Administración');
    expect(nombres).toContain('Reparación de impresoras');
    expect(nombres).toContain('Desarrollo de software');
  });

  it('crea reportes con número único REP-000001 y notificación persistente', async () => {
    const reporte = await service.crearReporte({
      titulo: 'Error al guardar presupuesto',
      descripcion: 'El sistema no guarda el presupuesto al confirmar.',
      destinatarios: [{ tipo: 'usuario', id: 'user-1', nombre: 'Administrador' }],
      prioridad: 'Crítica',
      modulo: 'Presupuestos',
      tipoInconveniente: 'Error al guardar'
    });

    expect(reporte.numero).toBe('REP-000001');
    expect(reporte.estado).toBe('Pendiente');
    expect(reporte.historial.length).toBe(1);

    const notificaciones = service.getNotificaciones('user-1');
    expect(notificaciones.length).toBe(1);
    expect(notificaciones[0].titulo).toBe('REPORTE ASIGNADO');
    expect(notificaciones[0].leida).toBeFalse();
  });

  it('numera el primer reporte como REP-000001 aunque ya existan avisos', async () => {
    await service.crearAviso({
      titulo: 'Aviso previo',
      descripcion: 'Comunicación interna previa.',
      destinatarios: [{ tipo: 'administrador', id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Normal'
    });

    const reporte = await service.crearReporte({
      titulo: 'Reporte posterior',
      descripcion: 'Falla detectada después del aviso.',
      destinatarios: [{ tipo: 'administrador', id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Normal'
    });

    expect(reporte.numero).toBe('REP-000001');
    expect(reporte.historial[0].detalle).toContain('REP-000001');
  });

  it('mantiene la notificación como leída al reiniciar el servicio', async () => {
    const aviso = await service.crearAviso({
      titulo: 'Compra de cartucho',
      descripcion: 'Solicito comprar un cartucho para la impresora del sector técnico.',
      destinatarios: [{ tipo: 'administrador', id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Normal'
    });

    const pendiente = service.getNotificaciones('user-1')[0];
    expect(pendiente.comunicacionId).toBe(aviso.id);

    await service.marcarNotificacionLeida(pendiente.id);
    const reiniciado = nuevoServicio();

    expect(reiniciado.contarNoLeidas('user-1')).toBe(0);
    expect(reiniciado.getNotificaciones('user-1').length).toBe(1);
    expect(reiniciado.getNotificaciones('user-1')[0].leida).toBeTrue();
  });

  it('no genera notificaciones duplicadas para el mismo destinatario', async () => {
    const aviso = await service.crearAviso({
      titulo: 'Falta de insumo',
      descripcion: 'Falta papel en el depósito.',
      destinatarios: [{ tipo: 'usuario', id: 'user-1', nombre: 'Administrador' }],
      prioridad: 'Baja'
    });

    await service.reasignar(aviso.id, { tipo: 'usuario', id: 'user-1', nombre: 'Administrador' });
    await service.reasignar(aviso.id, { tipo: 'usuario', id: 'user-1', nombre: 'Administrador' });

    expect(service.getNotificaciones('user-1').length).toBe(1);
  });

  it('conserva el historial completo con estados, respuestas y observaciones internas', async () => {
    const reporte = await service.crearReporte({
      titulo: 'Falla de impresora',
      descripcion: 'La impresora no responde.',
      destinatarios: [{ tipo: 'administrador', id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Alta',
      modulo: 'Impresoras',
      tipoInconveniente: 'Falla de hardware'
    });

    await service.confirmarRecepcion(reporte.id);
    await service.responder(reporte.id, 'Ya revisamos el equipo.');
    await service.agregarObservacionInterna(reporte.id, 'Pedir repuesto al depósito.');
    await service.cambiarEstado(reporte.id, 'En desarrollo');
    await service.registrarSolucion(reporte.id, 'Se reemplazó la placa.');

    const actualizado = service.obtenerPorId(reporte.id)!;
    const acciones = actualizado.historial.map(h => h.accion);

    expect(acciones).toContain('creación');
    expect(acciones).toContain('confirmación de recepción');
    expect(acciones).toContain('respuesta');
    expect(acciones).toContain('observación interna');
    expect(acciones).toContain('cambio de estado');
    expect(acciones).toContain('solución aplicada');
    expect(actualizado.estado).toBe('Solucionado');
    expect(actualizado.observacionesInternas).toEqual(['Pedir repuesto al depósito.']);
    expect(actualizado.fechaFinalizacion).toBeTruthy();
  });

  it('respeta estados válidos por tipo de comunicación', async () => {
    const aviso = await service.crearAviso({
      titulo: 'Tarea pendiente',
      descripcion: 'Revisar inventario.',
      destinatarios: [{ tipo: 'administrador', id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Normal'
    });

    await service.cambiarEstado(aviso.id, 'En desarrollo' as any);
    expect(service.obtenerPorId(aviso.id)?.estado).toBe('Pendiente');

  });

  it('marca leído un aviso cuando lo abre quien lo recibe, no quien lo envió', async () => {
    const datos = {
      titulo: 'Tarea pendiente',
      descripcion: 'Revisar inventario.',
      destinatarios: [{ tipo: 'administrador' as const, id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Normal' as const
    };
    const propio = await service.crearAviso(datos);
    await service.marcarLeido(propio.id);
    expect(service.obtenerPorId(propio.id)?.estado).toBe('Pendiente');
    expect(service.obtenerPorId(propio.id)?.fechaLectura).toBeFalsy();

    const recibido = await crear(authSinPermisos).crearAviso(datos);
    await service.marcarLeido(recibido.id);
    expect(service.obtenerPorId(recibido.id)?.estado).toBe('Leído');
    expect(service.obtenerPorId(recibido.id)?.fechaLectura).toBeTruthy();
  });

  it('asigna un responsable concreto a un área', async () => {
    const area = service.getAreas().find(a => a.nombre === 'Compras')!;
    const responsable = service.getResponsables().find(r => r.id === 'user-1')!;
    await service.asignarResponsable(area.id, responsable.id, responsable.nombre);

    expect(service.getAreas().find(a => a.id === area.id)?.responsableNombre).toBe('Administrador');
  });

  it('registra y publica actualizaciones con notificación interna', async () => {
    const actualizacion = await service.crearActualizacion({
      sistema: 'Sistema de gestión técnica',
      clienteInstalacion: 'Instalación local',
      modulo: 'Productos y stock',
      descripcionProblema: 'Inconveniente al actualizar el stock.',
      solucionImplementada: 'Se corrigió el cálculo de stock.',
      fechaIntervencion: '2026-11-29',
      versionAnterior: '1.0.7',
      versionNueva: '1.0.8',
      commitGit: 'abc123',
      responsable: 'admin',
      observacionesTecnicas: 'Verificado por el administrador.',
      tipo: 'Corrección de errores'
    });

    expect(actualizacion).not.toBeNull();
    expect(actualizacion!.numero).toBe('ACT-000001');
    expect(actualizacion!.estado).toBe('Registrada');

    await service.publicarActualizacion(actualizacion!.id);

    expect(service.getActualizaciones()[0].estado).toBe('Publicada');
    const notif = service.getNotificaciones('user-1').find(n => n.comunicacionId === actualizacion.id);
    expect(notif?.titulo).toBe('ACTUALIZACIÓN DISPONIBLE');
    expect(notif?.detalle).toContain('Versión: 1.0.8');
  });

  it('guarda WhatsApp deshabilitado aunque se intente habilitar desde el front', async () => {
    const config = service.getConfig();
    expect(config.whatsapp.habilitado).toBeFalse();

    await service.guardarConfig({
      ...config,
      whatsapp: {
        ...config.whatsapp,
        habilitado: true as false,
        proveedor: 'WhatsApp Cloud API',
        credencialEnServidor: true
      }
    });

    expect(service.getConfig().whatsapp.habilitado).toBeFalse();
    expect(service.getConfig().whatsapp.proveedor).toBe('WhatsApp Cloud API');
    expect(service.estadoWhatsApp).toContain('Envío automático deshabilitado');
  });

  it('reserva observaciones internas, reasignaciones y soluciones para el administrador', async () => {
    const sinPermisos = crear(authSinPermisos);
    const aviso = await service.crearAviso({
      titulo: 'Aviso de prueba',
      descripcion: 'Comunicación interna.',
      destinatarios: [{ tipo: 'administrador', id: 'administrador', nombre: 'Administrador general' }],
      prioridad: 'Normal'
    });

    await sinPermisos.agregarObservacionInterna(aviso.id, 'Observación no autorizada');
    await sinPermisos.reasignar(aviso.id, { tipo: 'usuario', id: 'user-1', nombre: 'Administrador' });
    await sinPermisos.registrarSolucion(aviso.id, 'Solución no autorizada');

    const final = service.obtenerPorId(aviso.id)!;
    expect(final.observacionesInternas).toEqual([]);
    expect(final.solucion).toBeUndefined();
    expect(final.responsableNombre).toBeUndefined();
    expect(final.historial.map(h => h.accion)).not.toContain('reasignación');
    expect(await sinPermisos.guardarArea({ nombre: 'Área no autorizada' })).toBeNull();
  });
});
