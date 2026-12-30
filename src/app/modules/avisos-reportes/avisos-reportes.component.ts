import { hoyISO } from '../../core/utils/fechas.utils';
import { alHaberNovedades } from '../../core/services/novedades.service';
import { AvisosService } from '../../core/ui/avisos.service';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { skip } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';
import { NombreEmpresaService } from '../../core/services/nombre-empresa.service';
import {
  linkWhatsApp,
  NOMBRE_SOPORTE_DESARROLLADOR,
  TELEFONO_SOPORTE_DESARROLLADOR,
} from '../../core/utils/whatsapp.utils';
import { Usuario } from '../usuarios/usuario.model';
import { UsuariosService } from '../usuarios/usuarios.service';
import { Tecnico } from '../tecnicos/tecnico.model';
import { TecnicosService } from '../tecnicos/tecnicos.service';
import {
  ActualizacionSistema,
  AdjuntoComunicacion,
  AreaTrabajo,
  Comunicacion,
  ConfiguracionAvisosReportes,
  DestinatarioComunicacion,
  EstadoComunicacion,
  ESTADOS_AVISO,
  ESTADOS_REPORTE,
  estadosPara,
  NotificacionComunicacion,
  PrioridadComunicacion,
  ResponsableArea,
  TIPOS_ACTUALIZACION,
  TipoComunicacion,
  TipoDestinatario,
} from './avisos-reportes.model';
import { AvisosReportesService } from './avisos-reportes.service';
import { HorasDesarrolloComponent } from '../control-interno/horas-desarrollo.component';

interface OpcionDestinatario {
  id: string;
  nombre: string;
  detalle: string;
}

type TabModule =
  | 'nuevo'
  | 'recibidos'
  | 'enviados'
  | 'historial'
  | 'notificaciones'
  | 'panel'
  | 'actualizaciones'
  | 'areas'
  | 'config'
  | 'horas';

@Component({
  standalone: true,
  selector: 'app-avisos-reportes',
  templateUrl: './avisos-reportes.component.html',
  styleUrls: ['./avisos-reportes.component.scss'],
  imports: [CommonModule, FormsModule, RouterLink, HorasDesarrolloComponent, FechaEntregaPickerComponent]
})
export class AvisosReportesComponent implements OnInit {
  private readonly avisos = inject(AvisosService);
  readonly router = inject(Router);

  tab: TabModule = 'nuevo';
  tipoNuevo: TipoComunicacion = 'Aviso';
  form: any;
  mensaje = '';
  mensajeError = false;

  areas: AreaTrabajo[] = [];
  responsables: ResponsableArea[] = [];
  usuarios: Usuario[] = [];
  tecnicos: Tecnico[] = [];

  // Listas estables para la plantilla: Angular 21 detecta cambios por identidad
  // y un getter que devuelve un array nuevo en cada Ciclo provoca NG0103.
  prioridades: PrioridadComunicacion[] = ['Baja', 'Normal', 'Alta', 'Crítica'];
  prioridadDropdownOpen = false;
  readonly estadosFiltro = [...new Set<EstadoComunicacion>([...ESTADOS_REPORTE, ...ESTADOS_AVISO])];

  /** Origen y destino fijos de toda comunicación: soporte del desarrollador. */
  readonly areaSoporte = 'Área de soporte: IT Solutions - Softwere';
  destinatariosPosibles: OpcionDestinatario[] = [];
  opcionesReasignacion: OpcionDestinatario[] = [];
  estadosSeleccion: EstadoComunicacion[] = [];
  listaBandeja: Comunicacion[] = [];
  notificacionesLista: NotificacionComunicacion[] = [];
  comunicacionesFiltradasLista: Comunicacion[] = [];
  actualizacionesLista: ActualizacionSistema[] = [];
  historialSeleccionada: Comunicacion['historial'] = [];

  seleccionada: Comunicacion | null = null;
  respuesta = '';
  observacionInterna = '';
  solucion = '';
  reasignarDestinoId = '';
  reasignarResponsableId = '';

  filtros: Record<string, string> = {
    desde: '', hasta: '', generador: '', destinatario: '', area: '', tipo: '', prioridad: '', estado: ''
  };

  actualizacionForm: any;
  nuevaArea = '';
  areaResponsableId = '';
  responsableManual = '';
  responsableManualArea = '';

  config: ConfiguracionAvisosReportes;
  tiposActualizacion = TIPOS_ACTUALIZACION;

  private ultimoGuardado: Comunicacion | null = null;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private service: AvisosReportesService,
    private auth: AuthService,
    private empresaService: NombreEmpresaService,
    private usuariosService: UsuariosService,
    private tecnicosService: TecnicosService,
    private route: ActivatedRoute
  ) {
    alHaberNovedades(() => this.actualizarListas());
    this.config = this.service.getConfig();
    this.form = this.formVacia();
    this.actualizacionForm = this.actualizacionVacia();
  }

  async ngOnInit(): Promise<void> {
    this.recargarCatalogos();
    // Con el módulo ya abierto, la campana solo cambia los parámetros de la dirección.
    this.route.queryParamMap.pipe(skip(1), takeUntilDestroyed(this.destroyRef)).subscribe(p => this.abrirSegunRuta(p));
    await this.abrirSegunRuta(this.route.snapshot.queryParamMap);
  }

  private async abrirSegunRuta(parametros: ParamMap): Promise<void> {
    const comunicacionId = parametros.get('comunicacion');
    if (comunicacionId) {
      await this.abrir(this.service.obtenerPorId(comunicacionId));
      this.cambiarTab('recibidos');
    }
    const actualizacionId = parametros.get('actualizacion');
    if (actualizacionId) this.cambiarTab('actualizaciones');
    const seccion = parametros.get('seccion');
    if (seccion === 'horas' && this.esAdmin) this.cambiarTab('horas');
  }

  // ── Catálogos y permisos ────────────────────────────────────────────────

  get esAdmin(): boolean {
    return this.auth.getCurrentUserRole() === 'Administrador' || this.auth.tienePermiso('controlInterno');
  }

  get uid(): string {
    return `user-${this.auth.getCurrentUserId() || 0}`;
  }

  get autorNombre(): string {
    return this.auth.getCurrentUser();
  }

  private recargarCatalogos(): void {
    this.areas = this.service.getAreas();
    this.responsables = this.service.getResponsables();
    this.usuarios = this.usuariosService.getAll().filter(u => u.activo !== false);
    this.tecnicos = this.tecnicosService.getAll().filter(t => t.activo !== false);
    this.actualizarCatalogosDerivados();
    this.actualizarListas();
  }

  private actualizarCatalogosDerivados(): void {
    if (this.form.destinoTipo === 'usuario') {
      this.destinatariosPosibles = this.usuarios.map(u => ({ id: `user-${u.id}`, nombre: u.nombre, detalle: u.rol }));
    } else if (this.form.destinoTipo === 'tecnico') {
      this.destinatariosPosibles = this.tecnicos.map(t => ({ id: `tecnico-${t.id}`, nombre: t.nombre, detalle: t.especialidades.join(', ') || t.tipo }));
    } else if (this.form.destinoTipo === 'area') {
      this.destinatariosPosibles = this.areas.map(a => ({ id: a.id, nombre: a.nombre, detalle: a.responsableNombre ? `Responsable: ${a.responsableNombre}` : 'Sin responsable asignado' }));
    } else {
      this.destinatariosPosibles = [{ id: 'administrador', nombre: 'Administrador general', detalle: 'Todos los usuarios con rol Administrador' }];
    }
    this.opcionesReasignacion = [
      { id: 'administrador', nombre: 'Administrador general', detalle: 'Rol Administrador' },
      ...this.usuarios.map(u => ({ id: `user-${u.id}`, nombre: u.nombre, detalle: u.rol })),
      ...this.tecnicos.map(t => ({ id: `tecnico-${t.id}`, nombre: t.nombre, detalle: 'Técnico' })),
      ...this.areas.map(a => ({ id: a.id, nombre: a.nombre, detalle: 'Área' })),
    ];
    this.estadosSeleccion = this.seleccionada ? estadosPara(this.seleccionada.tipo) : [];
  }

  cambiarTab(tab: TabModule): void {
    this.tab = tab;
    this.actualizarListas();
  }

  /** Cambio de pestaña desde el menú: cierra el seguimiento y el mensaje anterior. */
  irA(tab: TabModule): void {
    this.seleccionada = null;
    this.mensaje = '';
    this.cambiarTab(tab);
  }

  get muestraSeguimiento(): boolean {
    return ['recibidos', 'enviados', 'historial', 'panel'].includes(this.tab);
  }

  async verSeguimiento(com: Comunicacion | undefined): Promise<void> {
    this.mensaje = '';
    await this.abrir(com);
    // El seguimiento se abre arriba de la lista: se vuelve al comienzo del área que se desplaza.
    document.querySelector('.app-main')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }

  async abrirDesdeNotificacion(notificacion: NotificacionComunicacion): Promise<void> {
    this.cambiarTab('historial');
    await this.verSeguimiento(this.service.obtenerPorId(notificacion.comunicacionId));
  }

  filtrar(campo: string, valor: string): void {
    this.filtros[campo] = valor;
    this.actualizarListas();
  }

  actualizarListas(): void {
    this.listaBandeja = this.tab === 'recibidos' ? this.service.getRecibidos(this.uid)
      : this.tab === 'enviados' ? this.service.getEnviados(this.uid)
        : this.service.getComunicaciones();
    this.notificacionesLista = this.service.getNotificaciones(this.uid);
    this.comunicacionesFiltradasLista = this.filtrarComunicaciones();
    this.actualizacionesLista = this.service.getActualizaciones();
    this.historialSeleccionada = this.seleccionada ? this.service.getHistorial(this.seleccionada.id) : [];
    this.estadosSeleccion = this.seleccionada ? estadosPara(this.seleccionada.tipo) : [];
  }

  private seleccionar(com: Comunicacion | null): void {
    this.seleccionada = com;
    this.actualizarListas();
  }

  private formVacia(): any {
    return {
      titulo: '',
      descripcion: '',
      areaOrigenId: '',
      destinoTipo: 'administrador' as TipoDestinatario,
      destinoId: 'administrador',
      areaDestinoId: '',
      prioridad: 'Normal' as PrioridadComunicacion,
      fechaLimite: new Date().toISOString(),
      modulo: '',
      tipoInconveniente: '',
      adjuntos: [] as AdjuntoComunicacion[]
    };
  }

  private actualizacionVacia(): any {
    return {
      sistema: 'Sistema de gestión técnica',
      clienteInstalacion: '',
      modulo: '',
      descripcionProblema: '',
      solucionImplementada: '',
      fechaIntervencion: hoyISO(),
      versionAnterior: '',
      versionNueva: '',
      commitGit: '',
      responsable: this.auth.getCurrentUser(),
      observacionesTecnicas: '',
      tipo: TIPOS_ACTUALIZACION[0]
    };
  }

  cambiarDestinoTipo(): void {
    this.actualizarCatalogosDerivados();
    this.form.destinoId = this.destinatariosPosibles[0]?.id ?? '';
  }

  /** Fecha y hora fijas que se registrarán con el aviso/reporte. */
  get fechaHoraRegistroTexto(): string {
    const iso = this.form?.fechaLimite;
    if (!iso) return '';
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return '';
    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(fecha);
  }

  /** Mismo patrón visual del selector de prioridad de las órdenes de trabajo. */
  prioridadClass(prioridad?: string): Record<string, boolean> {
    return {
      'prioridad--baja': prioridad === 'Baja',
      'prioridad--normal': !prioridad || prioridad === 'Normal',
      'prioridad--alta': prioridad === 'Alta',
      'prioridad--urgente': prioridad === 'Crítica' || prioridad === 'Urgente',
      'prioridad--critica': prioridad === 'Crítica',
    };
  }

  togglePrioridadDropdown(): void {
    this.prioridadDropdownOpen = !this.prioridadDropdownOpen;
  }

  seleccionarPrioridad(prioridad: PrioridadComunicacion): void {
    this.form.prioridad = prioridad;
    this.prioridadDropdownOpen = false;
  }

  prioridadDescripcion(prioridad: PrioridadComunicacion): string {
    const descripciones: Record<PrioridadComunicacion, string> = {
      Baja: 'Sin urgencia',
      Normal: 'Atención estándar',
      Alta: 'Requiere atención preferente',
      Crítica: 'Atención inmediata',
    };
    return descripciones[prioridad];
  }

  // ── Altas ───────────────────────────────────────────────────────────────

  onArchivosSeleccionados(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivos = Array.from(input.files ?? []);
    const promises = archivos.map(file => new Promise<AdjuntoComunicacion | null>(resolve => {
      if (file.size > 1024 * 1024) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve({
        nombre: file.name,
        tipo: file.type,
        tamano: file.size,
        dataUrl: String(reader.result ?? ''),
      });
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    }));

    Promise.all(promises).then(adjuntos => {
      const validos = adjuntos.filter((a): a is AdjuntoComunicacion => a !== null);
      this.form.adjuntos = [...(this.form.adjuntos ?? []), ...validos];
      if (validos.length < archivos.length) {
        this.mostrarMensaje('Los archivos de más de 1 MB no se adjuntan para no exceder el almacenamiento local.', true);
      }
    });
  }

  quitarAdjunto(index: number): void {
    this.form.adjuntos.splice(index, 1);
  }

  async guardar(fechaRegistro?: string): Promise<void> {
    if (!this.form.titulo.trim() || !this.form.descripcion.trim()) {
      this.mostrarMensaje('Completá el título y el detalle del aviso/reporte antes de guardar y enviar.', true);
      return;
    }

    const timestamp = fechaRegistro || new Date().toISOString();
    this.form.fechaLimite = timestamp;

    const destinatarios: DestinatarioComunicacion[] = [{
      tipo: 'administrador' as TipoDestinatario,
      id: 'administrador',
      nombre: this.areaSoporte,
    }];

    const request = {
      titulo: this.form.titulo,
      descripcion: this.form.descripcion,
      areaOrigenId: undefined,
      areaOrigenNombre: this.areaSoporte,
      destinatarios,
      areaDestinoId: undefined,
      areaDestinoNombre: this.areaSoporte,
      prioridad: this.form.prioridad,
      fechaLimite: timestamp,
      fechaRegistro: timestamp,
      adjuntos: this.form.adjuntos ?? [],
      modulo: this.form.modulo,
      tipoInconveniente: this.form.tipoInconveniente,
    };

    const guardado = this.tipoNuevo === 'Reporte'
      ? await this.service.crearReporte(request)
      : await this.service.crearAviso(request);

    this.ultimoGuardado = guardado;
    this.mostrarMensaje(`${this.tipoNuevo} ${guardado.numero} guardado correctamente en ${this.areaSoporte} el ${this.formatearFechaHoraRegistro(guardado.createdAt)}. La notificación queda pendiente hasta que se consulte.`);
    this.form = this.formVacia();
    this.recargarCatalogos();
  }

  /**
   * Guarda el aviso/reporte y abre WhatsApp con el mensaje ya redactado para
   * soporte del desarrollador. El envío siempre lo confirma la persona en
   * WhatsApp; desde el sistema no se dispara ningún envío automático.
   */
  async enviarPorWhatsApp(): Promise<void> {
    this.ultimoGuardado = null;
    const tipo = this.tipoNuevo;
    const fechaRegistro = new Date().toISOString();
    this.form.fechaLimite = fechaRegistro;
    const datos = {
      ...this.form,
      adjuntos: [...(this.form.adjuntos ?? [])],
    };

    await this.guardar(fechaRegistro);
    if (this.mensajeError) return;

    const creado = this.ultimoGuardado;
    if (!creado) return;

    const empresa = this.empresaService.get() || 'No especificada';

    const lineas = [
      `Hola, ${NOMBRE_SOPORTE_DESARROLLADOR}:`,
      '',
      `DE: ${empresa}`,
      `USUARIO: ${this.auth.getCurrentUser()}`,
      `${tipo.toUpperCase()} ${creado.numero}`,
      `Registrado el ${this.formatearFechaHoraRegistro(creado.createdAt)}`,
      `Prioridad: ${creado.prioridad}`,
      '',
      `Título: ${datos.titulo}`,
      `Detalle del aviso/reporte: ${datos.descripcion}`,
    ];

    if (tipo === 'Reporte') {
      lineas.push(
        `Modalidad en la que ocurre el problema que describe: ${datos.modulo || 'No especificado'}`,
        `Tipo de inconveniente: ${datos.tipoInconveniente || 'No especificado'}`,
      );
    }

    lineas.push(
      `Origen: ${this.areaSoporte}`,
      `Destino: ${this.areaSoporte}`,
      '',
      `Destinatario: ${NOMBRE_SOPORTE_DESARROLLADOR}`,
    );

    window.open(linkWhatsApp(TELEFONO_SOPORTE_DESARROLLADOR, lineas.join('\n')), '_blank', 'noopener');
    this.mostrarMensaje(
      `${tipo} ${creado.numero} guardado y preparado para enviar por WhatsApp a ${NOMBRE_SOPORTE_DESARROLLADOR}. Confirmá el envío en WhatsApp. Quedó registrado y visible en Historial.`
    );
    this.seleccionada = null;
    this.cambiarTab('historial');
  }

  private formatearFechaHoraRegistro(iso: string): string {
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime())) return 'fecha no disponible';

    const dia = new Intl.DateTimeFormat('es-AR', { weekday: 'long' }).format(fecha);
    const fechaCorta = new Intl.DateTimeFormat('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    }).format(fecha);
    const hora = new Intl.DateTimeFormat('es-AR', {
      hour: '2-digit', minute: '2-digit', hour12: false
    }).format(fecha);

    return `${dia} ${fechaCorta} ${hora}`;
  }

  limpiar(): void {
    this.form = this.formVacia();
    this.actualizarCatalogosDerivados();
    this.mostrarMensaje('Formulario limpio.');
  }

  private mostrarMensaje(texto: string, error = false): void {
    this.mensaje = texto;
    this.mensajeError = error;
    this.avisos.mostrar(error ? 'error' : 'success', texto);
  }

  // ── Bandejas ────────────────────────────────────────────────────────────

  async marcarNotificacionLeida(notificacion: NotificacionComunicacion): Promise<void> {
    await this.service.marcarNotificacionLeida(notificacion.id);
    this.actualizarListas();
  }

  async marcarNotificacionPendiente(notificacion: NotificacionComunicacion): Promise<void> {
    await this.service.marcarNotificacionPendiente(notificacion.id);
    this.actualizarListas();
  }

  async abrir(com: Comunicacion | null | undefined): Promise<void> {
    if (!com) return;
    const actual = this.service.obtenerPorId(com.id);
    if (!actual) return;
    await this.service.marcarLeido(actual.id);
    this.seleccionar(this.service.obtenerPorId(actual.id) ?? null);
    this.respuesta = '';
    this.observacionInterna = '';
    this.solucion = '';
    this.reasignarDestinoId = this.opcionesReasignacion[0]?.id ?? '';
    this.reasignarResponsableId = this.responsables[0]?.id ?? '';
  }

  async marcarPendiente(com: Comunicacion): Promise<void> {
    await this.service.marcarPendiente(com.id);
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje('Comunicación marcada como pendiente.');
  }

  async confirmar(com: Comunicacion): Promise<void> {
    await this.service.confirmarRecepcion(com.id);
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje('Recepción confirmada y registrada en el historial.');
  }

  async resolver(com: Comunicacion): Promise<void> {
    await this.cambiarEstado(com, com.tipo === 'Reporte' ? 'Solucionado' : 'Resuelto');
  }

  async responder(com: Comunicacion): Promise<void> {
    await this.service.responder(com.id, this.respuesta);
    this.respuesta = '';
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje('Respuesta agregada al historial.');
  }

  async cambiarEstado(com: Comunicacion, estado: string): Promise<void> {
    await this.service.cambiarEstado(com.id, estado as EstadoComunicacion);
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje(`Estado actualizado a ${estado}.`);
  }

  async aplicarSolucion(com: Comunicacion): Promise<void> {
    await this.service.registrarSolucion(com.id, this.solucion);
    this.solucion = '';
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje('Solución registrada. La comunicación quedó resuelta.');
  }

  async agregarObservacion(com: Comunicacion): Promise<void> {
    await this.service.agregarObservacionInterna(com.id, this.observacionInterna);
    this.observacionInterna = '';
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje('Observación interna registrada. No es visible para usuarios comunes.');
  }

  async reasignar(com: Comunicacion): Promise<void> {
    const opcion = this.opcionesReasignacion.find(o => o.id === this.reasignarDestinoId);
    const responsable = this.responsables.find(r => r.id === this.reasignarResponsableId);
    if (!opcion) {
      this.mostrarMensaje('Seleccioná un destinatario para reasignar.', true);
      return;
    }
    const tipo: TipoDestinatario = opcion.id.startsWith('tecnico-') ? 'tecnico'
      : opcion.id.startsWith('user-') ? 'usuario'
        : opcion.id === 'administrador' ? 'administrador' : 'area';
    const destino: DestinatarioComunicacion = {
      tipo,
      id: opcion.id,
      nombre: opcion.nombre,
      areaId: tipo === 'area' ? opcion.id : undefined,
    };
    await this.service.reasignar(com.id, destino, responsable);
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje('Reasignación registrada y notificación generada para el nuevo destinatario.');
  }

  // ── Panel administrativo ────────────────────────────────────────────────

  private filtrarComunicaciones(): Comunicacion[] {
    const f = this.filtros;
    const normalizar = (valor: string) => (valor ?? '').toLowerCase().trim();
    return this.service.getComunicaciones().filter(com => {
      const fecha = com.createdAt.slice(0, 10);
      if (f.desde && fecha < f.desde) return false;
      if (f.hasta && fecha > f.hasta) return false;
      if (f.tipo && com.tipo !== f.tipo) return false;
      if (f.prioridad && com.prioridad !== f.prioridad) return false;
      if (f.estado && com.estado !== f.estado) return false;
      if (f.generador && !normalizar(com.autorNombre).includes(normalizar(f.generador))) return false;
      if (f.destinatario && !com.destinatarios.some(d => normalizar(d.nombre).includes(normalizar(f.destinatario)))) return false;
      if (f.area && !normalizar(`${com.areaOrigenNombre ?? ''} ${com.areaDestinoNombre ?? ''}`).includes(normalizar(f.area))) return false;
      return true;
    });
  }

  get totalPendientes(): number {
    return this.service.getComunicaciones().filter(c => c.estado === 'Pendiente').length;
  }

  get totalCriticos(): number {
    return this.service.getComunicaciones().filter(c => c.prioridad === 'Crítica' && !['Cerrado', 'Solucionado', 'Resuelto'].includes(c.estado)).length;
  }

  get totalDesarrollo(): number {
    return this.service.getComunicaciones().filter(c => c.estado === 'En desarrollo').length;
  }

  get totalSolucionados(): number {
    return this.service.getComunicaciones().filter(c => ['Solucionado', 'Resuelto', 'Cerrado'].includes(c.estado)).length;
  }

  get totalAvisosNoLeidos(): number {
    return this.service.getAvisos().filter(a => !a.fechaLectura).length;
  }

  limpiarFiltros(): void {
    this.filtros = { desde: '', hasta: '', generador: '', destinatario: '', area: '', tipo: '', prioridad: '', estado: '' };
    this.actualizarListas();
  }

  // ── Actualizaciones del sistema ─────────────────────────────────────────

  async guardarActualizacion(): Promise<void> {
    const f = this.actualizacionForm;
    if (!f.sistema.trim() || !f.descripcionProblema.trim() || !f.solucionImplementada.trim()) {
      this.mostrarMensaje('Completá sistema, problema y solución antes de guardar.', true);
      return;
    }
    const creada = await this.service.crearActualizacion(f);
    if (!creada) {
      this.mostrarMensaje('No tenés permisos para registrar actualizaciones.', true);
      return;
    }
    this.mostrarMensaje(`Actualización ${creada.numero} registrada. Publicala cuando esté implementada y verificada.`);
    this.actualizacionForm = this.actualizacionVacia();
    this.actualizarListas();
  }

  async publicar(actualizacion: ActualizacionSistema): Promise<void> {
    await this.service.publicarActualizacion(actualizacion.id);
    this.mostrarMensaje(`Actualización ${actualizacion.numero} publicada. Se generó una notificación interna para los usuarios afectados.`);
    this.actualizarListas();
  }

  /** Envía recordatorios automáticos para todas las comunicaciones pendientes del panel. */
  async enviarRecordatoriosAutomaticos(): Promise<void> {
    const enviados = await this.service.enviarRecordatoriosAutomaticos();
    this.mostrarMensaje(`Se registraron ${enviados} recordatorio(s) automático(s) para comunicaciones pendientes.`);
    this.actualizarListas();
  }

  /** Registra la solución de una comunicación en un horario específico. */
  async resolverEnHorario(com: Comunicacion): Promise<void> {
    if (!this.solucion.trim()) {
      this.mostrarMensaje('Ingresá la solución antes de resolver en horario.', true);
      return;
    }
    const fechaHora = this.form.fechaLimite || new Date().toISOString();
    await this.service.resolverEnHorario(com.id, this.solucion, fechaHora);
    this.solucion = '';
    this.seleccionar(this.service.obtenerPorId(com.id) ?? null);
    this.mostrarMensaje(`Solución registrada en horario para ${com.numero}.`);
  }

  // ── Áreas, responsables y configuración ─────────────────────────────────

  async guardarArea(): Promise<void> {
    if (!this.nuevaArea.trim()) {
      this.mostrarMensaje('Ingresá el nombre del área.', true);
      return;
    }
    const area = await this.service.guardarArea({ nombre: this.nuevaArea });
    if (!area) {
      this.mostrarMensaje('No tenés permisos para configurar áreas.', true);
      return;
    }
    if (this.areaResponsableId) {
      const responsable = this.responsables.find(r => r.id === this.areaResponsableId);
      if (responsable) await this.service.asignarResponsable(area.id, responsable.id, responsable.nombre);
    }
    this.nuevaArea = '';
    this.areaResponsableId = '';
    this.recargarCatalogos();
    this.mostrarMensaje(`Área ${area.nombre} guardada.`);
  }

  async asignarResponsable(area: AreaTrabajo): Promise<void> {
    const selector = document.getElementById(`resp-${area.id}`) as HTMLSelectElement | null;
    const responsableId = selector?.value || area.responsableId;
    const responsable = this.responsables.find(r => r.id === responsableId);
    if (!responsable) {
      this.mostrarMensaje('Seleccioná un responsable válido.', true);
      return;
    }
    await this.service.asignarResponsable(area.id, responsable.id, responsable.nombre);
    this.recargarCatalogos();
    this.mostrarMensaje(`Responsable ${responsable.nombre} asignado a ${area.nombre}.`);
  }

  async crearResponsable(): Promise<void> {
    if (!this.responsableManual.trim()) {
      this.mostrarMensaje('Ingresá el nombre del responsable.', true);
      return;
    }
    await this.service.crearResponsable(this.responsableManual, this.responsableManualArea || undefined);
    this.responsableManual = '';
    this.responsableManualArea = '';
    this.recargarCatalogos();
    this.mostrarMensaje('Responsable configurado.');
  }

  async guardarConfig(): Promise<void> {
    this.config = await this.service.guardarConfig(this.config);
    this.mostrarMensaje('Configuración guardada. El envío automático de WhatsApp continúa deshabilitado.');
  }

}
