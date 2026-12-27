import { Injectable } from '@angular/core';
import { AlmacenApi, DatosMesa } from '../../core/datos/almacen-api.service';
import { AuthService } from '../../core/services/auth.service';
import { TecnicosService } from '../tecnicos/tecnicos.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import {
  ActualizacionSistema,
  AreaTrabajo,
  Aviso,
  Comunicacion,
  ComunicacionBase,
  ConfiguracionAvisosReportes,
  CONFIG_AVISOS_REPORTES_BASE,
  DestinatarioComunicacion,
  EstadoComunicacion,
  nivelPrioridad,
  NotificacionComunicacion,
  PrioridadComunicacion,
  Reporte,
  ResponsableArea,
  TipoActualizacion,
  TipoComunicacion,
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
 * Avisos, reportes, notificaciones y actualizaciones de la mesa de ayuda.
 *
 * La numeración, el historial y el reparto de notificaciones los resuelve el
 * servidor. Después de cada acción se vuelve a pedir el estado del módulo.
 */
@Injectable({ providedIn: 'root' })
export class AvisosReportesService {
  private readonly ruta = '/avisos-reportes';

  constructor(
    private auth: AuthService,
    private usuariosService: UsuariosService,
    private tecnicosService: TecnicosService,
    private almacen: AlmacenApi
  ) {}

  private get mesa(): DatosMesa {
    return this.almacen.datos.mesa;
  }

  private async ejecutar<T>(pedido: Promise<T>): Promise<T> {
    const resultado = await this.almacen.escribir(pedido);
    await this.refrescar();
    return resultado;
  }

  private async refrescar(): Promise<void> {
    await this.almacen.escribir(
      this.almacen.api.get<DatosMesa>(`${this.ruta}/resumen`),
      mesa => { this.almacen.datos.mesa = mesa; }
    );
  }

  private async accion(id: string, nombre: string, cuerpo: object = {}): Promise<void> {
    await this.ejecutar(this.almacen.api.post(`${this.ruta}/${encodeURIComponent(id)}/${nombre}`, cuerpo));
  }

  private uidActual(): string {
    return `user-${this.auth.getCurrentUserId() || 0}`;
  }

  /** Las operaciones del panel requieren rol Administrador o permiso controlInterno. */
  private puedeAdministrar(): boolean {
    return this.auth.getCurrentUserRole?.() === 'Administrador'
      || this.auth.tienePermiso?.('controlInterno') === true;
  }

  // ── Catálogos: áreas y responsables ─────────────────────────────────────

  getAreas(): AreaTrabajo[] {
    return structuredClone(this.mesa.areas);
  }

  async guardarArea(area: Partial<AreaTrabajo> & { nombre: string }): Promise<AreaTrabajo | null> {
    if (!this.puedeAdministrar()) return null;
    const { nombre, responsableId, responsableNombre } = area;
    return this.ejecutar(this.almacen.api.post<AreaTrabajo>(`${this.ruta}/areas`, { nombre, responsableId, responsableNombre }));
  }

  async asignarResponsable(areaId: string, responsableId: string, responsableNombre: string): Promise<AreaTrabajo | null> {
    if (!this.puedeAdministrar()) return null;
    return this.ejecutar(this.almacen.api.put<AreaTrabajo>(
      `${this.ruta}/areas/${encodeURIComponent(areaId)}/responsable`, { responsableId, responsableNombre }));
  }

  getResponsables(): ResponsableArea[] {
    return structuredClone(this.mesa.responsables);
  }

  async crearResponsable(nombre: string, areaId?: string): Promise<ResponsableArea | null> {
    if (!this.puedeAdministrar()) return null;
    return this.ejecutar(this.almacen.api.post<ResponsableArea>(`${this.ruta}/responsables`, { nombre, areaId }));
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

  crearAviso(request: ComunicacionRequest): Promise<Aviso> {
    return this.crearComunicacion('Aviso', request) as Promise<Aviso>;
  }

  crearReporte(request: ComunicacionRequest): Promise<Reporte> {
    return this.crearComunicacion('Reporte', request) as Promise<Reporte>;
  }

  private crearComunicacion(tipo: TipoComunicacion, r: ComunicacionRequest): Promise<Comunicacion> {
    return this.ejecutar(this.almacen.api.post<Comunicacion>(this.ruta, {
      tipo,
      titulo: r.titulo,
      descripcion: r.descripcion,
      areaOrigenId: r.areaOrigenId,
      areaOrigenNombre: r.areaOrigenNombre,
      destinatarios: r.destinatarios,
      areaDestinoId: r.areaDestinoId,
      areaDestinoNombre: r.areaDestinoNombre,
      prioridad: r.prioridad || undefined,
      fechaLimite: r.fechaLimite || undefined,
      fechaRegistro: r.fechaRegistro || undefined,
      adjuntos: r.adjuntos,
      modulo: r.modulo || undefined,
      tipoInconveniente: r.tipoInconveniente || undefined
    }));
  }

  // ── Recordatorios ───────────────────────────────────────────────────────

  /** Envía un recordatorio para una comunicación pendiente (aviso/reporte). */
  enviarRecordatorio(id: string): Promise<void> {
    return this.accion(id, 'recordatorio');
  }

  /** Envía recordatorios para todas las comunicaciones pendientes. */
  async enviarRecordatoriosAutomaticos(): Promise<number> {
    const pendientes = this.getComunicaciones().filter(c => c.estado === 'Pendiente');
    for (const c of pendientes) {
      await this.almacen.api.post(`${this.ruta}/${encodeURIComponent(c.id)}/recordatorio`);
    }
    await this.refrescar();
    return pendientes.length;
  }

  // ── Consultas ───────────────────────────────────────────────────────────

  getComunicaciones(): Comunicacion[] {
    return structuredClone(this.mesa.comunicaciones);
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
    return structuredClone(this.mesa.notificaciones).filter(n => n.destinatarioUid === uid);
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

  async marcarNotificacionLeida(id: string): Promise<void> {
    if (!this.mesa.notificaciones.some(n => n.id === id && !n.leida)) return;
    await this.ejecutar(this.almacen.api.post(`${this.ruta}/notificaciones/${encodeURIComponent(id)}/leida`));
  }

  async marcarNotificacionPendiente(id: string): Promise<void> {
    await this.ejecutar(this.almacen.api.post(`${this.ruta}/notificaciones/${encodeURIComponent(id)}/pendiente`));
  }

  marcarLeido(id: string): Promise<void> {
    return this.accion(id, 'leido');
  }

  marcarPendiente(id: string): Promise<void> {
    return this.accion(id, 'pendiente');
  }

  confirmarRecepcion(id: string): Promise<void> {
    return this.accion(id, 'confirmar');
  }

  async responder(id: string, texto: string): Promise<void> {
    if (texto.trim()) await this.accion(id, 'responder', { texto });
  }

  async agregarObservacionInterna(id: string, texto: string): Promise<void> {
    if (this.puedeAdministrar() && texto.trim()) await this.accion(id, 'observacion', { texto });
  }

  cambiarEstado(id: string, estado: EstadoComunicacion): Promise<void> {
    return this.accion(id, 'estado', { estado });
  }

  async reasignar(id: string, destinatario: DestinatarioComunicacion, responsable?: ResponsableArea): Promise<void> {
    if (this.puedeAdministrar()) await this.accion(id, 'reasignar', { destinatario, responsable });
  }

  /** Registra una solución aplicada, opcionalmente en un horario específico. */
  async resolverEnHorario(id: string, solucion: string, fechaHora?: string): Promise<void> {
    if (this.puedeAdministrar() && solucion.trim()) {
      await this.accion(id, 'solucion', { solucion, fechaHora: fechaHora || undefined });
    }
  }

  registrarSolucion(id: string, solucion: string): Promise<void> {
    return this.resolverEnHorario(id, solucion);
  }

  cerrar(id: string): Promise<void> {
    return this.cambiarEstado(id, 'Cerrado');
  }

  reabrir(id: string): Promise<void> {
    return this.cambiarEstado(id, 'Reabierto');
  }

  // ── Actualizaciones del sistema ─────────────────────────────────────────

  getActualizaciones(): ActualizacionSistema[] {
    return structuredClone(this.mesa.actualizaciones);
  }

  async crearActualizacion(r: ActualizacionRequest): Promise<ActualizacionSistema | null> {
    if (!this.puedeAdministrar()) return null;
    return this.ejecutar(this.almacen.api.post<ActualizacionSistema>(`${this.ruta}/actualizaciones`, {
      sistema: r.sistema,
      clienteInstalacion: r.clienteInstalacion,
      modulo: r.modulo,
      descripcionProblema: r.descripcionProblema,
      solucionImplementada: r.solucionImplementada,
      fechaIntervencion: r.fechaIntervencion,
      versionAnterior: r.versionAnterior,
      versionNueva: r.versionNueva,
      commitGit: r.commitGit,
      responsable: r.responsable,
      observacionesTecnicas: r.observacionesTecnicas,
      tipo: r.tipo
    }));
  }

  async publicarActualizacion(id: string): Promise<void> {
    if (!this.puedeAdministrar()) return;
    await this.ejecutar(this.almacen.api.post(`${this.ruta}/actualizaciones/${encodeURIComponent(id)}/publicar`));
  }

  // ── Configuración (WhatsApp opcional y tema solo del módulo) ────────────

  getConfig(): ConfiguracionAvisosReportes {
    const guardada = this.almacen.configuracion<Partial<ConfiguracionAvisosReportes>>('avisos-reportes') ?? {};
    return {
      whatsapp: {
        ...CONFIG_AVISOS_REPORTES_BASE.whatsapp,
        ...(guardada.whatsapp ?? {}),
        habilitado: false,
        estado: CONFIG_AVISOS_REPORTES_BASE.whatsapp.estado,
      },
    };
  }

  async guardarConfig(config: ConfiguracionAvisosReportes): Promise<ConfiguracionAvisosReportes> {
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
    await this.almacen.guardarConfiguracion('avisos-reportes', normalizada);
    return normalizada;
  }

  get estadoWhatsApp(): string {
    return this.getConfig().whatsapp.estado;
  }
}
