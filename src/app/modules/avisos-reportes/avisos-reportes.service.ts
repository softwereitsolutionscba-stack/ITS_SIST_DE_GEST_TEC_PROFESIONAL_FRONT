import { Injectable } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { TecnicosService } from '../tecnicos/tecnicos.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import {
  ActualizacionSistema,
  AREAS_BASE,
  AreaTrabajo,
  Aviso,
  Comunicacion,
  ComunicacionBase,
  ConfiguracionAvisosReportes,
  CONFIG_AVISOS_REPORTES_BASE,
  DestinatarioComunicacion,
  EstadoComunicacion,
  estadosPara,
  nivelPrioridad,
  NotificacionComunicacion,
  PrioridadComunicacion,
  Reporte,
  ResponsableArea,
  TipoActualizacion,
  TipoComunicacion,
  TipoDestinatario,
  TipoNotificacionComunicacion,
} from './avisos-reportes.model';

export interface ComunicacionRequest {
  titulo: string;
  descripcion: string;
  areaOrigenId?: string;
  areaOrigenNombre?: string;
  destinatarios: DestinatarioComunicacion[];
  areaDestinoId?: string;
  areaDestinoNombre?: string;
  prioridad: PrioridadComunicacion;
  fechaLimite?: string;
  fechaRegistro?: string;
  adjuntos?: ComunicacionBase['adjuntos'];
  modulo?: string;
  tipoInconveniente?: string;
}

export interface ActualizacionRequest {
  sistema: string;
  clienteInstalacion: string;
  modulo: string;
  descripcionProblema: string;
  solucionImplementada: string;
  fechaIntervencion: string;
  versionAnterior: string;
  versionNueva: string;
  commitGit: string;
  responsable: string;
  observacionesTecnicas: string;
  tipo: TipoActualizacion;
}

/**
 * Persistencia del módulo AVISOS – REPORTES – MESA DE AYUDA.
 *
 * Hoy usa localStorage, igual que el resto del sistema. Las operaciones están
 * concentradas aquí para poder reemplazar este repositorio por Firestore sin
 * cambiar los componentes ni los modelos.
 */
@Injectable({ providedIn: 'root' })
export class AvisosReportesService {
  private readonly KEY_AVISOS = 'st_avisos_reportes_avisos';
  private readonly KEY_REPORTES = 'st_avisos_reportes_reportes';
  private readonly KEY_NOTIFICACIONES = 'st_avisos_reportes_notificaciones';
  private readonly KEY_AREAS = 'st_avisos_reportes_areas';
  private readonly KEY_RESPONSABLES = 'st_avisos_reportes_responsables';
  private readonly KEY_ACTUALIZACIONES = 'st_avisos_reportes_actualizaciones';
  private readonly KEY_CONFIG = 'st_avisos_reportes_config';

  constructor(
    private auth: AuthService,
    private usuariosService: UsuariosService,
    private tecnicosService: TecnicosService
  ) {
    this.seedAreas();
    this.seedConfig();
  }

  // ── Lectura / escritura ──────────────────────────────────────────────────

  private leer<T>(key: string, fallback: T): T {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    try {
      const valor = JSON.parse(raw);
      return (valor ?? fallback) as T;
    } catch {
      return fallback;
    }
  }

  private escribir<T>(key: string, valor: T): void {
    localStorage.setItem(key, JSON.stringify(valor));
  }

  private uidActual(): string {
    return `user-${this.auth.getCurrentUserId() || 0}`;
  }

  /** Las operaciones del panel requieren rol Administrador o permiso controlInterno. */
  private puedeAdministrar(): boolean {
    return this.auth.getCurrentUserRole?.() === 'Administrador'
      || this.auth.tienePermiso?.('controlInterno') === true;
  }

  private ahora(): string {
    return new Date().toISOString();
  }

  private nuevoId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  // ── Catálogos: áreas y responsables ─────────────────────────────────────

  private seedAreas(): void {
    const raw = localStorage.getItem(this.KEY_AREAS);
    if (raw != null) return;
    const ahora = this.ahora();
    const areas: AreaTrabajo[] = AREAS_BASE.map((nombre, index) => ({
      id: `area-${index + 1}`,
      nombre,
      activo: true,
      createdAt: ahora,
    }));
    this.escribir(this.KEY_AREAS, areas);
  }

  getAreas(): AreaTrabajo[] {
    this.seedAreas();
    return this.leer<AreaTrabajo[]>(this.KEY_AREAS, []).filter(a => a.activo !== false);
  }

  guardarArea(area: Partial<AreaTrabajo> & { nombre: string }): AreaTrabajo | null {
    if (!this.puedeAdministrar()) return null;
    const areas = this.leer<AreaTrabajo[]>(this.KEY_AREAS, []);
    const nombre = area.nombre.trim();
    const existente = areas.find(a => a.nombre.trim().toLowerCase() === nombre.toLowerCase());
    if (existente) return existente;

    const nueva: AreaTrabajo = {
      id: area.id || this.nuevoId('area'),
      nombre,
      responsableId: area.responsableId,
      responsableNombre: area.responsableNombre,
      activo: area.activo !== false,
      createdAt: area.createdAt || this.ahora(),
    };
    areas.push(nueva);
    this.escribir(this.KEY_AREAS, areas);
    return nueva;
  }

  asignarResponsable(areaId: string, responsableId: string, responsableNombre: string): AreaTrabajo | null {
    if (!this.puedeAdministrar()) return null;
    const areas = this.leer<AreaTrabajo[]>(this.KEY_AREAS, []);
    const index = areas.findIndex(a => a.id === areaId);
    if (index === -1) return null;
    areas[index] = { ...areas[index], responsableId, responsableNombre };
    this.escribir(this.KEY_AREAS, areas);
    return areas[index];
  }

  getResponsables(): ResponsableArea[] {
    const derivados: ResponsableArea[] = [
      ...this.usuariosService.getAll()
        .filter(u => u.activo !== false)
        .map(u => ({ id: `user-${u.id}`, nombre: u.nombre, origen: 'usuario' as const, referenciaId: String(u.id) })),
      ...this.tecnicosService.getAll()
        .filter(t => t.activo !== false)
        .map(t => ({ id: `tecnico-${t.id}`, nombre: t.nombre, origen: 'tecnico' as const, referenciaId: String(t.id) })),
    ];
    const manuales = this.leer<ResponsableArea[]>(this.KEY_RESPONSABLES, []);
    const todos = [...derivados, ...manuales];
    return todos.filter((r, i) => todos.findIndex(x => x.id === r.id) === i);
  }

  crearResponsable(nombre: string, areaId?: string): ResponsableArea | null {
    if (!this.puedeAdministrar()) return null;
    const responsable: ResponsableArea = {
      id: this.nuevoId('responsable'),
      nombre: nombre.trim(),
      origen: 'manual',
      areaId,
    };
    const actuales = this.leer<ResponsableArea[]>(this.KEY_RESPONSABLES, []);
    actuales.push(responsable);
    this.escribir(this.KEY_RESPONSABLES, actuales);
    return responsable;
  }

  private resolverDestinatarios(destinatarios: DestinatarioComunicacion[]): Array<{ uid: string; nombre: string }> {
    const resultado: Array<{ uid: string; nombre: string }> = [];
    const push = (uid: string, nombre: string) => {
      if (uid && !resultado.some(r => r.uid === uid)) resultado.push({ uid, nombre });
    };

    const usuarios = this.usuariosService.getAll().filter(u => u.activo !== false);
    const tecnicos = this.tecnicosService.getAll().filter(t => t.activo !== false);
    const admins = usuarios.filter(u => u.rol === 'Administrador');

    (destinatarios ?? []).forEach(dest => {
      const id = String(dest.id ?? '').replace(/^(usuario|user|tecnico|area|administrador)-/, '');
      if (dest.tipo === 'usuario') {
        const usuario = usuarios.find(u => String(u.id) === id);
        if (usuario) push(`user-${usuario.id}`, usuario.nombre);
      } else if (dest.tipo === 'tecnico') {
        const tecnico = tecnicos.find(t => String(t.id) === id);
        if (tecnico) push(`tecnico-${tecnico.id}`, tecnico.nombre);
      } else if (dest.tipo === 'administrador') {
        admins.forEach(u => push(`user-${u.id}`, u.nombre));
      } else if (dest.tipo === 'area') {
        const areaId = dest.areaId || `area-${id}`;
        const antes = resultado.length;
        const responsables = this.getResponsables().filter(r => r.areaId === areaId);
        if (responsables.length) {
          responsables.forEach(r => push(r.id, r.nombre));
        } else {
          const asignados = this.getAreas().filter(a => a.id === areaId && a.responsableId);
          asignados.forEach(a => push(a.responsableId!, a.responsableNombre || a.nombre));
        }
        if (resultado.length === antes) admins.forEach(u => push(`user-${u.id}`, u.nombre));
      }
    });

    return resultado;
  }

  // ── Altas ───────────────────────────────────────────────────────────────

  private siguienteNumero(tipo: TipoComunicacion): string {
    // La numeración es independiente por tipo: el primer reporte es REP-000001
    // aunque ya existan avisos con numeración AVI.
    const lista = tipo === 'Reporte'
      ? this.leer<Reporte[]>(this.KEY_REPORTES, [])
      : this.leer<Aviso[]>(this.KEY_AVISOS, []);
    const prefijo = tipo === 'Reporte' ? 'REP' : 'AVI';
    const mayor = lista.reduce((max, item) => {
      const match = /(\d+)$/.exec(item.numero || '');
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    return `${prefijo}-${String(mayor + 1).padStart(6, '0')}`;
  }

  private registrarNotificaciones(com: Comunicacion | ActualizacionSistema, tipo: TipoNotificacionComunicacion): void {
    const notificaciones = this.leer<NotificacionComunicacion[]>(this.KEY_NOTIFICACIONES, []);
    const ahora = this.ahora();

    const crear = (uid: string, nombre: string, titulo: string, detalle: string, prioridad: PrioridadComunicacion) => {
      const id = `${com.id}::${uid}`;
      if (notificaciones.some(n => n.id === id)) return;
      notificaciones.push({
        id,
        comunicacionId: com.id,
        tipo,
        titulo,
        detalle,
        autorNombre: 'autorNombre' in com ? com.autorNombre : 'IT Solutions',
        destinatarioUid: uid,
        destinatarioNombre: nombre,
        estado: 'estado' in com ? com.estado : 'Publicada',
        prioridad,
        leida: false,
        createdAt: ahora,
        ruta: `/avisos-reportes?${tipo === 'Actualización' ? 'actualizacion' : 'comunicacion'}=${com.id}`,
      });
    };

    if (tipo === 'Actualización') {
      const actualizacion = com as ActualizacionSistema;
      this.usuariosService.getAll().filter(u => u.activo !== false).forEach(u => {
        crear(
          `user-${u.id}`,
          u.nombre,
          'ACTUALIZACIÓN DISPONIBLE',
          `${actualizacion.descripcionProblema || 'Actualización del sistema'} — Versión: ${actualizacion.versionNueva || '—'}. Estado: Implementada y verificada.`,
          'Normal'
        );
      });
    } else {
      const comunicacion = com as Comunicacion;
      const titulo = comunicacion.tipo === 'Reporte' ? 'REPORTE ASIGNADO' : 'AVISO RECIBIDO';
      const detalle = `De: ${comunicacion.autorNombre}. Para: ${comunicacion.destinatarios.map(d => d.nombre).join(', ') || 'Área asignada'}. Asunto: ${comunicacion.titulo}. Estado: ${comunicacion.estado}.`;
      this.resolverDestinatarios(comunicacion.destinatarios).forEach(d => crear(d.uid, d.nombre, titulo, detalle, comunicacion.prioridad));
    }

    this.escribir(this.KEY_NOTIFICACIONES, notificaciones);
  }

  crearAviso(request: ComunicacionRequest): Aviso {
    return this.crearComunicacion('Aviso', request) as Aviso;
  }

  crearReporte(request: ComunicacionRequest): Reporte {
    return this.crearComunicacion('Reporte', request) as Reporte;
  }

  private crearComunicacion(tipo: TipoComunicacion, request: ComunicacionRequest): Comunicacion {
    const ahora = request.fechaRegistro || this.ahora();
    const numero = this.siguienteNumero(tipo);
    const base: ComunicacionBase = {
      id: this.nuevoId(tipo === 'Reporte' ? 'rep' : 'avi'),
      numero,
      tipo,
      titulo: request.titulo.trim(),
      descripcion: request.descripcion.trim(),
      autorUid: this.uidActual(),
      autorNombre: this.auth.getCurrentUser(),
      areaOrigenId: request.areaOrigenId,
      areaOrigenNombre: request.areaOrigenNombre,
      destinatarios: request.destinatarios ?? [],
      areaDestinoId: request.areaDestinoId,
      areaDestinoNombre: request.areaDestinoNombre,
      responsableId: undefined,
      responsableNombre: undefined,
      prioridad: request.prioridad || 'Normal',
      fechaLimite: request.fechaLimite || request.fechaRegistro || undefined,
      adjuntos: request.adjuntos ?? [],
      estado: tipo === 'Reporte' ? 'Pendiente' : 'Pendiente',
      createdAt: ahora,
      updatedAt: ahora,
      observacionesInternas: [],
      historial: [{
        id: this.nuevoId('int'),
        fecha: ahora,
        usuarioUid: this.uidActual(),
        usuarioNombre: this.auth.getCurrentUser(),
        accion: 'creación',
        detalle: `${tipo} ${numero} creado por ${this.auth.getCurrentUser()}.`,
      }],
    };

    const com: Comunicacion = tipo === 'Reporte'
      ? {
          ...base,
          tipo: 'Reporte',
          estado: 'Pendiente',
          modulo: request.modulo || 'No especificado',
          tipoInconveniente: request.tipoInconveniente || 'No especificado',
        } as Reporte
      : { ...base, tipo: 'Aviso', estado: 'Pendiente' } as Aviso;

    this.guardarComunicacion(com);
    this.registrarNotificaciones(com, tipo);
    return com;
  }

  private guardarComunicacion(com: Comunicacion): void {
    const key = com.tipo === 'Reporte' ? this.KEY_REPORTES : this.KEY_AVISOS;
    const lista = this.leer<Comunicacion[]>(key, []);
    const index = lista.findIndex(c => c.id === com.id);
    if (index === -1) {
      lista.push(com);
    } else {
      lista[index] = com;
    }
    this.escribir(key, lista);
  }

  private actualizarComunicacion(id: string, fn: (com: Comunicacion) => void): Comunicacion | undefined {
    const com = this.obtenerPorId(id);
    if (!com) return undefined;
    fn(com);
    com.updatedAt = this.ahora();
    this.guardarComunicacion(com);
    return com;
  }

  private registrarIntervencion(
    com: Comunicacion,
    accion: string,
    detalle: string,
    extra: Record<string, string> = {}
  ): void {
    com.historial = [...(com.historial ?? []), {
      id: this.nuevoId('int'),
      fecha: this.ahora(),
      usuarioUid: this.uidActual(),
      usuarioNombre: this.auth.getCurrentUser(),
      accion,
      detalle,
      ...extra,
    }];
  }

  // ── Recordatorios automáticos ───────────────────────────────────────────

  /** Envía un recordatorio para una comunicación pendiente (aviso/reporte). */
  enviarRecordatorio(id: string): void {
    const com = this.obtenerPorId(id);
    if (!com) return;
    const estadosFinales = ['Cerrado', 'Solucionado', 'Resuelto'];
    if (estadosFinales.includes(com.estado)) return;
    const notificaciones = this.leer<NotificacionComunicacion[]>(this.KEY_NOTIFICACIONES, []);
    const uid = this.uidActual();
    const yaExistente = notificaciones.some(
      n => n.comunicacionId === com.id && n.destinatarioUid === uid && n.id === `${com.id}::${uid}::recordatorio`
    );
    if (yaExistente) return;
    notificaciones.push({
      id: `${com.id}::${uid}::recordatorio`,
      comunicacionId: com.id,
      tipo: com.tipo,
      titulo: com.tipo === 'Reporte' ? 'REPORTE EN ESPERA DE RESOLUCIÓN' : 'AVISO EN ESPERA DE RESOLUCIÓN',
      detalle: `Recordatorio: ${com.tipo} ${com.numero} — ${com.titulo}. Estado actual: ${com.estado}.`,
      autorNombre: 'Sistema',
      destinatarioUid: uid,
      destinatarioNombre: this.auth.getCurrentUser(),
      estado: com.estado,
      prioridad: com.prioridad,
      leida: false,
      createdAt: this.ahora(),
      ruta: `/avisos-reportes?comunicacion=${com.id}`,
    });
    this.escribir(this.KEY_NOTIFICACIONES, notificaciones);
  }

  /** Envía recordatorios automáticos para todas las comunicaciones pendientes. */
  enviarRecordatoriosAutomaticos(): number {
    const pendientes = this.getComunicaciones().filter(c => c.estado === 'Pendiente');
    pendientes.forEach(c => this.enviarRecordatorio(c.id));
    return pendientes.length;
  }

  // ── Consultas ───────────────────────────────────────────────────────────

  getComunicaciones(): Comunicacion[] {
    return [...this.leer<Aviso[]>(this.KEY_AVISOS, []), ...this.leer<Reporte[]>(this.KEY_REPORTES, [])]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getAvisos(): Aviso[] {
    return this.getComunicaciones().filter((c): c is Aviso => c.tipo === 'Aviso');
  }

  getReportes(): Reporte[] {
    return this.getComunicaciones().filter((c): c is Reporte => c.tipo === 'Reporte');
  }

  obtenerPorId(id: string): Comunicacion | undefined {
    return this.getComunicaciones().find(c => c.id === id);
  }

  getHistorial(id: string): Comunicacion['historial'] {
    return this.obtenerPorId(id)?.historial ?? [];
  }

  getRecibidos(uid = this.uidActual()): Comunicacion[] {
    return this.getComunicaciones().filter(c => this.resolverDestinatarios(c.destinatarios).some(d => d.uid === uid));
  }

  getEnviados(uid = this.uidActual()): Comunicacion[] {
    return this.getComunicaciones().filter(c => c.autorUid === uid);
  }

  getNotificaciones(uid = this.uidActual()): NotificacionComunicacion[] {
    return this.leer<NotificacionComunicacion[]>(this.KEY_NOTIFICACIONES, [])
      .filter(n => n.destinatarioUid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getNotificacionesPendientes(uid = this.uidActual()): NotificacionComunicacion[] {
    const peso = { critico: 0, aviso: 1, info: 2 };
    return this.getNotificaciones(uid)
      .filter(n => !n.leida)
      .sort((a, b) =>
        peso[nivelPrioridad(a.prioridad)] - peso[nivelPrioridad(b.prioridad)]
        || b.createdAt.localeCompare(a.createdAt));
  }

  contarNoLeidas(uid = this.uidActual()): number {
    return this.getNotificacionesPendientes(uid).length;
  }

  // ── Seguimiento ─────────────────────────────────────────────────────────

  marcarNotificacionLeida(id: string): void {
    const notificaciones = this.leer<NotificacionComunicacion[]>(this.KEY_NOTIFICACIONES, []);
    const index = notificaciones.findIndex(n => n.id === id);
    if (index === -1 || notificaciones[index].leida) return;
    notificaciones[index] = { ...notificaciones[index], leida: true, fechaLectura: this.ahora() };
    this.escribir(this.KEY_NOTIFICACIONES, notificaciones);
  }

  marcarNotificacionPendiente(id: string): void {
    const notificaciones = this.leer<NotificacionComunicacion[]>(this.KEY_NOTIFICACIONES, []);
    const index = notificaciones.findIndex(n => n.id === id);
    if (index === -1) return;
    notificaciones[index] = { ...notificaciones[index], leida: false, fechaLectura: undefined };
    this.escribir(this.KEY_NOTIFICACIONES, notificaciones);
  }

  marcarLeido(id: string, uid = this.uidActual()): void {
    this.actualizarComunicacion(id, com => {
      com.fechaLectura = com.fechaLectura || this.ahora();
      if (com.tipo === 'Aviso' && com.estado === 'Pendiente') com.estado = 'Leído';
      this.registrarIntervencion(com, 'lectura', `${this.auth.getCurrentUser()} consultó la comunicación.`);
    });
    const notificacion = this.getNotificaciones(uid).find(n => n.comunicacionId === id && !n.leida);
    if (notificacion) this.marcarNotificacionLeida(notificacion.id);
  }

  marcarPendiente(id: string): void {
    this.actualizarComunicacion(id, com => {
      com.fechaLectura = undefined;
      com.fechaConfirmacion = undefined;
      if (estadosPara(com.tipo).includes('Pendiente')) com.estado = 'Pendiente' as EstadoComunicacion;
      this.registrarIntervencion(com, 'cambio de estado', 'Comunicación marcada como pendiente.', {
        estadoNuevo: 'Pendiente',
      });
    });
  }

  confirmarRecepcion(id: string): void {
    this.actualizarComunicacion(id, com => {
      com.fechaConfirmacion = this.ahora();
      if (com.tipo === 'Aviso') com.estado = 'Confirmado';
      else if (com.estado === 'Pendiente') com.estado = 'Recibido';
      this.registrarIntervencion(com, 'confirmación de recepción', `${this.auth.getCurrentUser()} confirmó la recepción.`);
    });
  }

  responder(id: string, texto: string): void {
    const respuesta = texto.trim();
    if (!respuesta) return;
    this.actualizarComunicacion(id, com => {
      this.registrarIntervencion(com, 'respuesta', respuesta);
    });
  }

  agregarObservacionInterna(id: string, texto: string): void {
    if (!this.puedeAdministrar()) return;
    const observacion = texto.trim();
    if (!observacion) return;
    this.actualizarComunicacion(id, com => {
      com.observacionesInternas = [...(com.observacionesInternas ?? []), observacion];
      this.registrarIntervencion(com, 'observación interna', 'Se agregó una observación interna (no visible para usuarios comunes).');
    });
  }

  cambiarEstado(id: string, estado: EstadoComunicacion): void {
    this.actualizarComunicacion(id, com => {
      if (!estadosPara(com.tipo).includes(estado)) return;
      const anterior = com.estado;
      com.estado = estado;
      if (estado === 'Solucionado' || estado === 'Resuelto' || estado === 'Cerrado') {
        com.fechaFinalizacion = com.fechaFinalizacion || this.ahora();
      }
      if (estado === 'Reabierto') com.fechaFinalizacion = undefined;
      this.registrarIntervencion(com, 'cambio de estado', `Estado cambiado a ${estado}.`, {
        estadoAnterior: anterior,
        estadoNuevo: estado,
      });
    });
  }

  reasignar(id: string, destinatario: DestinatarioComunicacion, responsable?: ResponsableArea): void {
    if (!this.puedeAdministrar()) return;
    const com = this.actualizarComunicacion(id, actual => {
      const anterior = actual.responsableNombre || actual.destinatarios.map(d => d.nombre).join(', ');
      if (!actual.destinatarios.some(d => d.id === destinatario.id && d.tipo === destinatario.tipo)) {
        actual.destinatarios = [...actual.destinatarios, destinatario];
      }
      if (responsable) {
        actual.responsableId = responsable.id;
        actual.responsableNombre = responsable.nombre;
      }
      this.registrarIntervencion(actual, 'reasignación', `Reasignado a ${responsable?.nombre || destinatario.nombre}.`, {
        responsableAnterior: anterior,
        responsableNuevo: responsable?.nombre || destinatario.nombre,
      });
    });
    if (com) this.registrarNotificaciones(com, com.tipo);
  }

  /** Registra una solución aplicada en un horario específico (resolución programada). */
  resolverEnHorario(id: string, solucion: string, fechaHora?: string): void {
    if (!this.puedeAdministrar()) return;
    const texto = solucion.trim();
    if (!texto) return;
    this.actualizarComunicacion(id, com => {
      const anterior = com.estado;
      com.solucion = texto;
      com.estado = com.tipo === 'Reporte' ? 'Solucionado' : 'Resuelto';
      com.fechaFinalizacion = fechaHora || this.ahora();
      this.registrarIntervencion(com, 'solución aplicada', texto, {
        estadoAnterior: anterior,
        estadoNuevo: com.estado,
      });
    });
  }

  registrarSolucion(id: string, solucion: string): void {
    if (!this.puedeAdministrar()) return;
    const texto = solucion.trim();
    if (!texto) return;
    this.actualizarComunicacion(id, com => {
      const anterior = com.estado;
      com.solucion = texto;
      com.estado = com.tipo === 'Reporte' ? 'Solucionado' : 'Resuelto';
      com.fechaFinalizacion = this.ahora();
      this.registrarIntervencion(com, 'solución aplicada', texto, {
        estadoAnterior: anterior,
        estadoNuevo: com.estado,
      });
    });
  }

  cerrar(id: string): void {
    this.cambiarEstado(id, 'Cerrado');
  }

  reabrir(id: string): void {
    this.cambiarEstado(id, 'Reabierto');
  }

  // ── Actualizaciones del sistema ─────────────────────────────────────────

  getActualizaciones(): ActualizacionSistema[] {
    return this.leer<ActualizacionSistema[]>(this.KEY_ACTUALIZACIONES, [])
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  crearActualizacion(request: ActualizacionRequest): ActualizacionSistema | null {
    if (!this.puedeAdministrar()) return null;
    const lista = this.leer<ActualizacionSistema[]>(this.KEY_ACTUALIZACIONES, []);
    const mayor = lista.reduce((max, a) => {
      const match = /(\d+)$/.exec(a.numero || '');
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    const actualizacion: ActualizacionSistema = {
      id: this.nuevoId('act'),
      numero: `ACT-${String(mayor + 1).padStart(6, '0')}`,
      sistema: request.sistema.trim(),
      clienteInstalacion: request.clienteInstalacion.trim(),
      modulo: request.modulo.trim(),
      descripcionProblema: request.descripcionProblema.trim(),
      solucionImplementada: request.solucionImplementada.trim(),
      fechaIntervencion: request.fechaIntervencion,
      versionAnterior: request.versionAnterior.trim(),
      versionNueva: request.versionNueva.trim(),
      commitGit: request.commitGit.trim(),
      responsable: request.responsable.trim(),
      observacionesTecnicas: request.observacionesTecnicas.trim(),
      tipo: request.tipo,
      estado: 'Registrada',
      notificados: [],
      createdAt: this.ahora(),
    };
    lista.push(actualizacion);
    this.escribir(this.KEY_ACTUALIZACIONES, lista);
    return actualizacion;
  }

  publicarActualizacion(id: string): void {
    if (!this.puedeAdministrar()) return;
    const lista = this.leer<ActualizacionSistema[]>(this.KEY_ACTUALIZACIONES, []);
    const index = lista.findIndex(a => a.id === id);
    if (index === -1) return;
    lista[index] = { ...lista[index], estado: 'Publicada' };
    this.escribir(this.KEY_ACTUALIZACIONES, lista);
    this.registrarNotificaciones(lista[index], 'Actualización');
  }

  // ── Configuración (WhatsApp opcional y tema solo del módulo) ────────────

  private seedConfig(): void {
    if (localStorage.getItem(this.KEY_CONFIG) != null) return;
    this.escribir(this.KEY_CONFIG, CONFIG_AVISOS_REPORTES_BASE);
  }

  getConfig(): ConfiguracionAvisosReportes {
    this.seedConfig();
    const guardada = this.leer<Partial<ConfiguracionAvisosReportes>>(this.KEY_CONFIG, {});
    return {
      whatsapp: {
        ...CONFIG_AVISOS_REPORTES_BASE.whatsapp,
        ...(guardada.whatsapp ?? {}),
        habilitado: false,
        estado: CONFIG_AVISOS_REPORTES_BASE.whatsapp.estado,
      },
    };
  }

  guardarConfig(config: ConfiguracionAvisosReportes): ConfiguracionAvisosReportes {
    if (!this.puedeAdministrar()) return this.getConfig();
    const normalizada: ConfiguracionAvisosReportes = {
      whatsapp: {
        habilitado: false,
        proveedor: config.whatsapp?.proveedor ?? '',
        endpoint: config.whatsapp?.endpoint ?? '',
        credencialEnServidor: config.whatsapp?.credencialEnServidor === true,
        estado: CONFIG_AVISOS_REPORTES_BASE.whatsapp.estado,
      },
    };
    this.escribir(this.KEY_CONFIG, normalizada);
    return normalizada;
  }

  get estadoWhatsApp(): string {
    return this.getConfig().whatsapp.estado;
  }
}
