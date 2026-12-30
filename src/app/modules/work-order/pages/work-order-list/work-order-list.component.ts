import { alHaberNovedades } from '../../../../core/services/novedades.service';
import { AvisosService } from '../../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { porId, Tabla } from '../../../../core/ui/tabla';
import { mensajeDeError } from '../../../../core/datos/api.service';
import { exportarExcel } from '../../../../core/utils/excel.utils';
import { fechaISO, hoyISO } from '../../../../core/utils/fechas.utils';
import { COLUMNAS_TABLERO, faltantesPara, TRANSICIONES } from '../../estados-orden';
import { saldoOrden, totalPagado } from '../../pagos.utils';
import type { MovimientoTablero } from '../../components/tablero-ordenes/tablero-ordenes.component';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { Tecnico } from '../../../tecnicos/tecnico.model';
import { TecnicosService } from '../../../tecnicos/tecnicos.service';
import { AuthService } from '../../../../core/services/auth.service';
import { UserRole } from '../../../usuarios/usuario.model';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { Cliente } from '../../../clientes-y-empresas/cliente.model';
import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';

const CLAVE_VISTA = 'soporte_ordenes_tablero';

@Component({
  standalone: false,
  selector: 'app-work-order-list',
  templateUrl: './work-order-list.component.html',
  styleUrls: ['./work-order-list.component.scss']
})
export class WorkOrderListComponent implements OnInit {
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);

  ordenes: WorkOrder[] = [];
  busqueda = '';
  filtroEstados: WorkOrder['estado'][] = [];
  filtroUrgente = false;
  filtroDropdownOpen = false;
  /** null = todos, 0 = sin técnico. */
  filtroTecnico: number | null = null;
  filtroDesde = '';
  filtroHasta = '';
  tablero = localStorage.getItem(CLAVE_VISTA) === '1';
  userRole: UserRole = 'Administrador';

  editandoFechaId: number | null = null;
  fechaEditTemp = '';

  // Detalle rápido de la orden desde la columna Acciones
  detalleAbierto = false;
  ordenDetalle: WorkOrder | null = null;

  readonly todosEstados: WorkOrder['estado'][] = [
    'Ingresada', 'Presupuestada', 'Aceptada',
    'En Reparación Interna', 'En Reparación Externa',
    'Lista para entregar', 'Entregada', 'Sin Reparación', 'Cancelada', 'Abandonado'
  ];

  get puedeCrear(): boolean {
    return this.userRole === 'Administrador' || this.userRole === 'Recepcionista';
  }

  get puedeEliminar(): boolean {
    return this.userRole === 'Administrador';
  }

  get filtroLabel(): string {
    if (this.filtroEstados.length === 0) return 'Todos los estados';
    if (this.filtroEstados.length === 1) return this.filtroEstados[0];
    return `${this.filtroEstados.length} estados seleccionados`;
  }

  toggleEstadoFiltro(estado: WorkOrder['estado']): void {
    if (this.filtroEstados.includes(estado)) {
      this.filtroEstados = this.filtroEstados.filter(e => e !== estado);
    } else {
      this.filtroEstados = [...this.filtroEstados, estado];
    }
  }

  limpiarFiltros(): void { this.filtroEstados = []; this.filtroUrgente = false; }

  get hayFiltros(): boolean {
    return !!this.busqueda.trim() || this.filtroEstados.length > 0 || this.filtroUrgente
      || this.filtroTecnico !== null || !!this.filtroDesde || !!this.filtroHasta;
  }

  limpiarTodo(): void {
    this.limpiarFiltros();
    this.busqueda = this.filtroDesde = this.filtroHasta = '';
    this.filtroTecnico = null;
  }

  readonly porId = porId;
  readonly tabla = new Tabla<WorkOrder>({
    equipo: o => `${o.marca} ${o.modelo ?? ''} ${o.nombre}`, nro: o => o.nro,
    tecnico: o => o.tecnicoId ? this.nombreTecnico(o.tecnicoId) : '', estado: o => this.todosEstados.indexOf(o.estado),
    prioridad: o => ['Baja', 'Normal', 'Alta', 'Urgente'].indexOf(o.prioridad ?? 'Normal'),
    fecha: o => fechaISO(o.fecha), entrega: o => fechaISO(o.fechaEntrega)
  }, 'nro', true);

  /** Las filas de la página actual. */
  get filas(): WorkOrder[] {
    return this.tabla.ver(this.ordenesFiltradas,
      this.busqueda, this.filtroEstados, this.filtroUrgente, this.filtroTecnico, this.filtroDesde, this.filtroHasta);
  }

  /** Descarga lo que se está viendo: respeta los filtros y el orden, con todas las páginas. */
  exportar(): void {
    exportarExcel('Órdenes', [
      { titulo: 'N°', valor: o => o.nro, tipo: 'numero' },
      { titulo: 'Fecha de ingreso', valor: o => o.fecha, tipo: 'fecha' },
      { titulo: 'Cliente', valor: o => o.nombre },
      { titulo: 'DNI', valor: o => o.dni },
      { titulo: 'Teléfono', valor: o => o.telefono },
      { titulo: 'Equipo', valor: o => o.tipoEquipo },
      { titulo: 'Marca', valor: o => o.marca },
      { titulo: 'Modelo', valor: o => o.modelo },
      { titulo: 'Falla', valor: o => o.falla },
      { titulo: 'Técnico', valor: o => o.tecnicoId ? this.nombreTecnico(o.tecnicoId) : '' },
      { titulo: 'Estado', valor: o => o.estado },
      { titulo: 'Prioridad', valor: o => o.prioridad ?? 'Normal' },
      { titulo: 'Fecha de entrega', valor: o => o.fechaEntrega, tipo: 'fecha' },
      ...(this.userRole === 'Técnico Externo' ? [] : [
        { titulo: 'Costo final', valor: (o: WorkOrder) => o.costoFinal, tipo: 'importe' as const },
        { titulo: 'Seña', valor: (o: WorkOrder) => o.sena, tipo: 'importe' as const },
        { titulo: 'Pagos', valor: (o: WorkOrder) => totalPagado(o) || null, tipo: 'importe' as const },
        { titulo: 'Falta cobrar', valor: (o: WorkOrder) => saldoOrden(o), tipo: 'importe' as const }
      ])
    ], this.tabla.ordenada(this.ordenesFiltradas));
  }

  // ── Tablero ──

  verTablero(tablero: boolean): void {
    this.tablero = tablero;
    localStorage.setItem(CLAVE_VISTA, tablero ? '1' : '0');
  }

  readonly nombreTecnicoTablero = (id?: number): string => id ? this.nombreTecnico(id) : 'Sin técnico';

  /** Aplica las mismas reglas que el formulario: un paso por vez y con los datos obligatorios. */
  async moverEnTablero({ orden, columna }: MovimientoTablero): Promise<void> {
    const externo = this.tecnicos.find(t => t.id === orden.tecnicoId)?.tipo === 'externo';
    const { estados, titulo } = COLUMNAS_TABLERO[columna];
    const destino = estados.length > 1 && externo ? estados[1] : estados[0];

    if (!TRANSICIONES[orden.estado].some(t => t.estado === destino)) {
      const siguiente = TRANSICIONES[orden.estado].find(t => t.tipo === 'avance')?.estado;
      this.showToast('error', `La orden #${orden.nro} está en «${orden.estado}»: no puede pasar directo a «${titulo}».`
        + (siguiente ? ` El paso que sigue es «${siguiente}».` : ''));
      return;
    }

    const falta = faltantesPara(orden, destino);
    if (falta.length) {
      if (await this.confirmacion.preguntar({
        titulo: `Faltan datos para pasar a «${titulo}»`, nombre: `Orden #${orden.nro} · ${orden.nombre}`,
        detalle: `Falta cargar ${new Intl.ListFormat('es').format(falta)}.`, aceptar: 'Abrir la orden'
      })) this.editarOrden(orden);
      return;
    }

    try {
      await this.service.update(orden.id, {
        estado: destino,
        historial: [...(orden.historial ?? []),
          { fecha: new Date().toISOString(), usuario: this.authService.getCurrentUser(), de: orden.estado, a: destino }],
        ...(destino === 'En Reparación Externa' && !orden.datosTercerizado
          ? { datosTercerizado: { tercerizadorId: orden.tecnicoId, fechaTercerizacion: hoyISO(), fechaIngreso: orden.fecha } }
          : {})
      });
      this.loadOrdenes();
      this.showToast('success', `Orden #${orden.nro} pasada a «${destino}».`);
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo mover la orden.'));
    }
  }

  badgeClass(estado: WorkOrder['estado']): Record<string, boolean> {
    return {
      'estado--ingresada':          estado === 'Ingresada',
      'estado--presupuestada':      estado === 'Presupuestada',
      'estado--aceptada':           estado === 'Aceptada',
      'estado--reparacion-interna': estado === 'En Reparación Interna',
      'estado--reparacion-externa': estado === 'En Reparación Externa',
      'estado--lista':              estado === 'Lista para entregar',
      'estado--entregada':          estado === 'Entregada',
      'estado--sin-reparacion':     estado === 'Sin Reparación',
      'estado--cancelada':          estado === 'Cancelada',
      'estado--abandonado':         estado === 'Abandonado',
    };
  }

  prioridadClass(prioridad?: string): Record<string, boolean> {
    return {
      'prioridad--baja':    prioridad === 'Baja',
      'prioridad--normal':  !prioridad || prioridad === 'Normal',
      'prioridad--alta':    prioridad === 'Alta',
      'prioridad--urgente': prioridad === 'Urgente',
    };
  }

  get ordenesFiltradas(): WorkOrder[] {
    let lista = this.ordenes;
    if (this.filtroEstados.length > 0) {
      lista = lista.filter(o => this.filtroEstados.includes(o.estado));
    }
    if (this.filtroUrgente) lista = lista.filter(o => !!o.urgente);
    if (this.filtroTecnico !== null) lista = lista.filter(o => (o.tecnicoId ?? 0) === this.filtroTecnico);
    if (this.filtroDesde) lista = lista.filter(o => fechaISO(o.fecha) >= this.filtroDesde);
    if (this.filtroHasta) lista = lista.filter(o => fechaISO(o.fecha) <= this.filtroHasta);
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(o =>
      o.nombre.toLowerCase().includes(q) ||
      o.marca.toLowerCase().includes(q) ||
      (o.modelo?.toLowerCase().includes(q) ?? false) ||
      o.nro.toString().includes(q)
    );
  }

  tecnicos: Tecnico[] = [];
  clientes: Cliente[] = [];

  constructor(
    private service: WorkOrderService,
    private clientesService: ClientesYEmpresasService,
    private tecnicosService: TecnicosService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {
    alHaberNovedades(() => this.leer());
  }

  ngOnInit(): void {
    this.userRole = this.authService.getCurrentUserRole();
    this.leer();
    const estadoParams = this.route.snapshot.queryParamMap.getAll('estado') as WorkOrder['estado'][];
    const validos = estadoParams.filter(e => this.todosEstados.includes(e));
    if (validos.length > 0) this.filtroEstados = validos;
  }

  private leer(): void {
    this.tecnicos = this.tecnicosService.getAll();
    this.clientes = this.clientesService.getAll();
    this.loadOrdenes();
  }

  private loadOrdenes(): void {
    let ordenes = this.service.getAll();
    if (this.userRole === 'Técnico Externo') {
      const tecnicoId = this.authService.getCurrentUserTecnicoId();
      if (tecnicoId) {
        ordenes = ordenes.filter(o => o.tecnicoId === tecnicoId);
      }
    }
    this.ordenes = ordenes;
  }

  nombreTecnico(tecnicoId?: number): string {
    if (!tecnicoId) return '—';
    return this.tecnicos.find(t => t.id === tecnicoId)?.nombre ?? '—';
  }

  editarFecha(orden: WorkOrder): void {
    this.editandoFechaId = orden.id;
    this.fechaEditTemp = orden.fechaEntrega || '';
  }

  cancelarFecha(): void {
    this.editandoFechaId = null;
  }

  async guardarFecha(orden: WorkOrder): Promise<void> {
    try {
      await this.service.update(orden.id, { fechaEntrega: this.fechaEditTemp || undefined });
      this.editandoFechaId = null;
      this.loadOrdenes();
      this.showToast('success', `Fecha de entrega actualizada (#${orden.nro}).`);
    } catch {
      this.showToast('error', 'No se pudo actualizar la fecha.');
    }
  }

  nuevaOrden(): void { this.router.navigate(['/ordenes/nueva']); }

  verDetalle(orden: WorkOrder): void {
    this.ordenDetalle = orden;
    this.detalleAbierto = true;
  }

  cerrarDetalle(): void {
    this.detalleAbierto = false;
    this.ordenDetalle = null;
  }

  editarOrden(orden: WorkOrder): void { this.router.navigate(['/ordenes', orden.id, 'editar']); }
  imprimirOrden(orden: WorkOrder): void { this.router.navigate(['/ordenes', orden.id, 'imprimir']); }
  remitoRetiro(orden: WorkOrder): void { this.router.navigate(['/ordenes', orden.id, 'remito']); }

  private linkSeguimiento(orden: WorkOrder): string {
    const base = `${window.location.protocol}//${window.location.host}`;
    return `${base}/#/seguimiento/${orden.id}`;
  }

  copiarLink(orden: WorkOrder): void {
    navigator.clipboard.writeText(this.linkSeguimiento(orden)).then(() => {
      this.showToast('success', `Link de seguimiento copiado (#${orden.nro})`);
    });
  }

  compartirWhatsApp(orden: WorkOrder): void {
    const mensaje = `Hola ${orden.nombre}, te compartimos el seguimiento de tu orden #${orden.nro}: ${this.linkSeguimiento(orden)}`;
    window.open(linkWhatsApp(orden.telefono, mensaje), '_blank');
  }

  clienteDeOrden(orden: WorkOrder): Cliente | undefined {
    if (orden.clienteId) {
      return this.clientes.find(c => c.id === orden.clienteId);
    }
    const nombre = `${orden.nombre ?? ''} ${orden.apellido ?? ''}`.trim().toLowerCase();
    return this.clientes.find(c =>
      c.nombre?.trim().toLowerCase() === nombre ||
      (!!orden.telefono && c.telefono === orden.telefono)
    );
  }

  clienteBloqueado(orden: WorkOrder): boolean {
    return this.clienteDeOrden(orden)?.activo === false;
  }

  async toggleBloqueoCliente(orden: WorkOrder): Promise<void> {
    const cliente = this.clienteDeOrden(orden);
    if (!cliente) {
      this.showToast('error', 'Esta orden no tiene un cliente registrado.');
      return;
    }
    try {
      await this.clientesService.update(cliente.id, { activo: !cliente.activo });
      cliente.activo = !cliente.activo;
      this.clientes = this.clientesService.getAll();
      this.showToast('success', cliente.activo ? 'Cliente activado.' : 'Cliente bloqueado.');
      this.cdr.detectChanges();
    } catch {
      this.showToast('error', 'No se pudo cambiar el estado del cliente.');
    }
  }

  async confirmarEliminar(orden: WorkOrder): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar esta orden?', `Orden #${orden.nro} · ${orden.nombre}`)) return;
    try {
      await this.service.delete(orden.id);
      this.loadOrdenes();
      this.showToast('success', `Orden #${orden.nro} eliminada.`);
    } catch {
      this.showToast('error', 'No se pudo eliminar la orden.');
    }
  }

  iconoEquipo(tipo: string): string {
    const map: Record<string, string> = {
      'Celular':   'smartphone',
      'PC':        'desktop_windows',
      'Notebook':  'laptop_mac',
      'Tablet':    'tablet_android',
      'Impresora': 'print'
    };
    return map[tipo] ?? 'devices';
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.avisos.mostrar(type, message);
  }
}
