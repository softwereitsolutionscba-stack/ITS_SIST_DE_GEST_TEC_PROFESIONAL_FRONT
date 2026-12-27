import { AvisosService } from '../../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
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
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(o =>
      o.nombre.toLowerCase().includes(q) ||
      o.marca.toLowerCase().includes(q) ||
      (o.modelo?.toLowerCase().includes(q) ?? false) ||
      o.nro.toString().includes(q)
    );
  }

  private tecnicos: Tecnico[] = [];
  clientes: Cliente[] = [];

  constructor(
    private service: WorkOrderService,
    private clientesService: ClientesYEmpresasService,
    private tecnicosService: TecnicosService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.userRole = this.authService.getCurrentUserRole();
    this.tecnicos = this.tecnicosService.getAll();
    this.clientes = this.clientesService.getAll();
    this.loadOrdenes();
    const estadoParams = this.route.snapshot.queryParamMap.getAll('estado') as WorkOrder['estado'][];
    const validos = estadoParams.filter(e => this.todosEstados.includes(e));
    if (validos.length > 0) this.filtroEstados = validos;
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
