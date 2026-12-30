import { alHaberNovedades } from '../../../core/services/novedades.service';
import { AvisosService } from '../../../core/ui/avisos.service';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { DatosTercerizado, WorkOrder, WorkOrderService } from '../../work-order/work-order.service';
import { Tecnico } from '../../tecnicos/tecnico.model';
import { TecnicosService } from '../../tecnicos/tecnicos.service';
import { porId, Tabla } from '../../../core/ui/tabla';
import { fechaISO, formatearFechaDocumento, hoyISO } from '../../../core/utils/fechas.utils';
import { linkWhatsApp } from '../../../core/utils/whatsapp.utils';
import { Cliente } from '../../clientes-y-empresas/cliente.model';
import { ClientesYEmpresasService } from '../../clientes-y-empresas/clientes.service';
import { mensajeDeError } from '../../../core/datos/api.service';

interface OrdenTercerizada extends WorkOrder {
  tercerizador: Tecnico | null;
  fechaIngresoTerc: string;
  fechaEntregaCliente?: string;
  garantiaTercero: string;
  garantiaEmpresa: string;
  activa: boolean;
}

interface OrdenVinculable {
  orden: WorkOrder;
  tercerizadorId: number | null;
}

interface EdicionTercerizado {
  tercerizadorId: number | null;
  fechaTercerizacion: string;
  fechaIngreso: string;
  fechaEntregaCliente: string;
  garantiaTercero: string;
  garantiaEmpresa: string;
  fechaGarantiaFin: string;
  observaciones: string;
}

const ESTADOS_ACTIVOS: WorkOrder['estado'][] = [
  'Ingresada', 'Presupuestada', 'Aceptada', 'En Reparación Interna', 'En Reparación Externa', 'Lista para entregar'
];

function edicionVacia(): EdicionTercerizado {
  return {
    tercerizadorId: null,
    fechaTercerizacion: hoyISO(),
    fechaIngreso: hoyISO(),
    fechaEntregaCliente: '',
    garantiaTercero: '',
    garantiaEmpresa: '',
    fechaGarantiaFin: '',
    observaciones: ''
  };
}

@Component({
  standalone: false,
  selector: 'app-tercerizados-list',
  templateUrl: './tercerizados-list.component.html',
  styleUrls: ['./tercerizados-list.component.scss']
})
export class TercerizadosListComponent implements OnInit, OnDestroy {
  private readonly avisos = inject(AvisosService);

  ordenes: OrdenTercerizada[] = [];
  tecnicosExternos: Tecnico[] = [];
  clientes: Cliente[] = [];
  busqueda = '';
  /** Por defecto se muestra el historial completo, incluidas las reparaciones finalizadas. */
  soloActivas = false;
  tercerizadorFiltro: number | null = null;

  // Detalle / edición del registro interno
  detalleAbierto = false;
  ordenDetalle: OrdenTercerizada | null = null;
  modoEdicionInterna = false;
  edicion: EdicionTercerizado = edicionVacia();

  // Vinculación manual de una orden existente
  vincularAbierto = false;
  ordenesVinculables: OrdenVinculable[] = [];


  constructor(
    private workOrderService: WorkOrderService,
    private tecnicosService: TecnicosService,
    private clientesService: ClientesYEmpresasService,
    private router: Router,
    private authService: AuthService
  ) {
    alHaberNovedades(() => this.cargar());
  }

  ngOnInit(): void {
    // Módulo de uso exclusivamente interno: un técnico externo no puede verlo.
    if (this.authService.getCurrentUserRole() === 'Técnico Externo') {
      this.router.navigate(['/ordenes']);
      return;
    }
    this.cargar();
  }

  ngOnDestroy(): void {
  }

  /** Relee las órdenes y arma el historial de equipos derivados a terceros. */
  cargar(): void {
    this.clientes = this.clientesService.getAll();
    const tecnicos = this.tecnicosService.getAll();
    this.tecnicosExternos = tecnicos.filter(t => t.tipo === 'externo');
    const tecnicosPorId = new Map(tecnicos.map(t => [t.id, t]));

    this.ordenes = this.workOrderService.getAll()
      .filter(o => this.esTercerizada(o, tecnicosPorId))
      .map(o => this.aOrdenTercerizada(o, tecnicosPorId))
      .sort((a, b) => (Number(b.activa) - Number(a.activa)) || (b.nro - a.nro));

    if (this.ordenDetalle) {
      const actual = this.ordenes.find(o => o.id === this.ordenDetalle!.id);
      this.ordenDetalle = actual ?? null;
      if (!actual) this.detalleAbierto = false;
    }
  }

  /** Una orden pertenece al historial si fue derivada a un técnico externo,
   *  está en reparación externa o ya tiene datos de tercerización guardados. */
  private esTercerizada(orden: WorkOrder, tecnicosPorId: Map<number, Tecnico>): boolean {
    if (orden.datosTercerizado) return true;
    if (orden.estado === 'En Reparación Externa') return true;
    const tecnico = orden.tecnicoId != null ? tecnicosPorId.get(orden.tecnicoId) : undefined;
    return tecnico?.tipo === 'externo';
  }

  private aOrdenTercerizada(orden: WorkOrder, tecnicosPorId: Map<number, Tecnico>): OrdenTercerizada {
    const datos = orden.datosTercerizado;
    const candidato = (datos?.tercerizadorId != null ? tecnicosPorId.get(datos.tercerizadorId) : undefined)
      ?? (orden.tecnicoId != null ? tecnicosPorId.get(orden.tecnicoId) : undefined);
    const tercerizador = candidato?.tipo === 'externo' ? candidato : null;

    return {
      ...orden,
      tercerizador,
      fechaIngresoTerc: datos?.fechaIngreso || orden.fecha,
      fechaEntregaCliente: datos?.fechaEntregaCliente || orden.fechaRetiro,
      garantiaTercero: datos?.garantiaTercero?.trim() || '',
      garantiaEmpresa: datos?.garantiaEmpresa?.trim() || orden.garantia?.trim() || '',
      activa: ESTADOS_ACTIVOS.includes(orden.estado)
    };
  }

  readonly porId = porId;
  readonly tabla = new Tabla<OrdenTercerizada>({
    tercerizador: o => o.tercerizador?.nombre, nro: o => o.nro, cliente: o => o.nombre, estado: o => o.estado,
    fecha: o => fechaISO(o.fechaIngresoTerc), garantia: o => o.garantiaEmpresa
  }, 'nro', true);

  get filas(): OrdenTercerizada[] {
    return this.tabla.ver(this.ordenesFiltradas, this.busqueda, this.soloActivas, this.tercerizadorFiltro);
  }

  get ordenesFiltradas(): OrdenTercerizada[] {
    let lista = this.ordenes;
    if (this.soloActivas) lista = lista.filter(o => o.activa);
    if (this.tercerizadorFiltro != null) {
      lista = lista.filter(o => o.tercerizador?.id === this.tercerizadorFiltro);
    }
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(o =>
      o.nombre.toLowerCase().includes(q) ||
      (o.apellido ?? '').toLowerCase().includes(q) ||
      o.marca.toLowerCase().includes(q) ||
      (o.modelo ?? '').toLowerCase().includes(q) ||
      o.tipoEquipo.toLowerCase().includes(q) ||
      (o.tercerizador?.nombre ?? '').toLowerCase().includes(q) ||
      o.estado.toLowerCase().includes(q) ||
      o.telefono.includes(q) ||
      o.nro.toString().includes(q)
    );
  }

  get total(): number { return this.ordenes.length; }
  get totalEnCurso(): number { return this.ordenes.filter(o => o.activa).length; }
  get totalFinalizadas(): number { return this.ordenes.filter(o => !o.activa).length; }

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

  formatearFecha(valor?: string | null): string {
    return formatearFechaDocumento(valor);
  }

  textoGarantia(orden: OrdenTercerizada, tipo: 'tercero' | 'empresa'): string {
    const valor = tipo === 'tercero' ? orden.garantiaTercero : orden.garantiaEmpresa;
    return valor || 'Sin datos';
  }

  claseGarantia(orden: OrdenTercerizada, tipo: 'tercero' | 'empresa'): string {
    const valor = tipo === 'tercero' ? orden.garantiaTercero : orden.garantiaEmpresa;
    if (!valor) return 'badge--sin-datos';
    const fin = orden.datosTercerizado?.fechaGarantiaFin;
    if (fin && fin < hoyISO()) return 'badge--vencida';
    return 'badge--vigente';
  }

  iniciales(nombre: string): string {
    return nombre.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  whatsappUrl(orden: OrdenTercerizada): string {
    if (!orden.tercerizador?.telefono) return '';
    const equipo = [orden.marca, orden.modelo].filter(Boolean).join(' ');
    return linkWhatsApp(
      orden.tercerizador.telefono,
      `Hola ${orden.tercerizador.nombre}, te contacto por la orden #${orden.nro} (${equipo}).`
    );
  }

  // ── Detalle ───────────────────────────────────────────────

  verDetalle(orden: OrdenTercerizada): void {
    this.ordenDetalle = orden;
    this.detalleAbierto = true;
    this.modoEdicionInterna = false;
    this.edicion = this.edicionDe(orden);
  }

  cerrarDetalle(): void {
    this.detalleAbierto = false;
    this.modoEdicionInterna = false;
    this.ordenDetalle = null;
  }

  editarInterno(): void {
    if (!this.ordenDetalle) return;
    this.edicion = this.edicionDe(this.ordenDetalle);
    this.modoEdicionInterna = true;
  }

  cancelarEdicionInterna(): void {
    if (this.ordenDetalle) this.edicion = this.edicionDe(this.ordenDetalle);
    this.modoEdicionInterna = false;
  }

  async guardarInterno(): Promise<void> {
    if (!this.ordenDetalle) return;
    const orden = this.ordenDetalle;
    const datos: DatosTercerizado = {
      tercerizadorId: this.edicion.tercerizadorId ?? undefined,
      fechaTercerizacion: this.edicion.fechaTercerizacion || orden.datosTercerizado?.fechaTercerizacion || hoyISO(),
      fechaIngreso: this.edicion.fechaIngreso || orden.fechaIngresoTerc || orden.fecha,
      fechaEntregaCliente: this.edicion.fechaEntregaCliente || undefined,
      garantiaTercero: this.edicion.garantiaTercero.trim() || undefined,
      garantiaEmpresa: this.edicion.garantiaEmpresa.trim() || undefined,
      fechaGarantiaFin: this.edicion.fechaGarantiaFin || undefined,
      observaciones: this.edicion.observaciones.trim() || undefined
    };
    await this.workOrderService.update(orden.id, { datosTercerizado: datos });
    this.mostrarToast('success', 'Registro interno actualizado.');
    this.cerrarDetalle();
    this.cargar();
  }

  private edicionDe(orden: OrdenTercerizada): EdicionTercerizado {
    const datos = orden.datosTercerizado;
    return {
      tercerizadorId: datos?.tercerizadorId ?? orden.tercerizador?.id ?? null,
      fechaTercerizacion: datos?.fechaTercerizacion || hoyISO(),
      fechaIngreso: datos?.fechaIngreso || orden.fecha,
      fechaEntregaCliente: datos?.fechaEntregaCliente || orden.fechaRetiro || '',
      garantiaTercero: datos?.garantiaTercero || '',
      garantiaEmpresa: datos?.garantiaEmpresa || orden.garantia || '',
      fechaGarantiaFin: datos?.fechaGarantiaFin || '',
      observaciones: datos?.observaciones || ''
    };
  }

  // ── Acciones sobre la orden ───────────────────────────────

  editarOrden(orden: WorkOrder): void {
    this.router.navigate(['/ordenes', orden.id, 'editar']);
  }

  imprimirOrden(orden: WorkOrder): void {
    this.router.navigate(['/ordenes', orden.id, 'imprimir']);
  }

  // ── Vincular una orden existente ──────────────────────────

  abrirVincular(): void {
    const yaVinculadas = new Set(this.ordenes.map(o => o.id));
    this.ordenesVinculables = this.workOrderService.getAll()
      .filter(o => !yaVinculadas.has(o.id))
      .sort((a, b) => b.nro - a.nro)
      .map(o => {
        const tecnico = o.tecnicoId != null
          ? this.tecnicosExternos.find(t => t.id === o.tecnicoId)
          : undefined;
        return { orden: o, tercerizadorId: tecnico?.id ?? this.tecnicosExternos[0]?.id ?? null };
      });
    this.vincularAbierto = true;
  }

  cerrarVincular(): void {
    this.vincularAbierto = false;
    this.ordenesVinculables = [];
  }

  async vincularOrden(item: OrdenVinculable): Promise<void> {
    if (item.tercerizadorId == null) {
      this.mostrarToast('error', 'Elegí un tercerizador externo para vincular la orden.');
      return;
    }
    const orden = item.orden;
    const datos: DatosTercerizado = {
      tercerizadorId: item.tercerizadorId,
      fechaTercerizacion: hoyISO(),
      fechaIngreso: orden.fecha || hoyISO(),
      fechaEntregaCliente: orden.estado === 'Entregada'
        ? (orden.fechaRetiro || hoyISO())
        : undefined,
      garantiaEmpresa: orden.garantia?.trim() || undefined
    };
    await this.workOrderService.update(orden.id, { datosTercerizado: datos });
    this.mostrarToast('success', `Orden #${orden.nro} incorporada al historial de tercerizados.`);
    this.cerrarVincular();
    this.cargar();
  }

  clienteDeOrden(orden: OrdenTercerizada): Cliente | undefined {
    if (orden.clienteId) return this.clientes.find(c => c.id === orden.clienteId);
    const nombre = `${orden.nombre ?? ''} ${orden.apellido ?? ''}`.trim().toLowerCase();
    return this.clientes.find(c =>
      c.nombre?.trim().toLowerCase() === nombre ||
      (!!orden.telefono && c.telefono === orden.telefono)
    );
  }

  clienteBloqueado(orden: OrdenTercerizada): boolean {
    return this.clienteDeOrden(orden)?.activo === false;
  }

  async toggleBloqueoCliente(orden: OrdenTercerizada): Promise<void> {
    const cliente = this.clienteDeOrden(orden);
    if (!cliente) {
      this.mostrarToast('error', 'Esta orden no tiene un cliente registrado.');
      return;
    }
    try {
      await this.clientesService.update(cliente.id, { activo: !cliente.activo });
      cliente.activo = !cliente.activo;
      this.clientes = this.clientesService.getAll();
      this.mostrarToast('success', cliente.activo ? 'Cliente activado.' : 'Cliente bloqueado.');
    } catch (error) {
      this.mostrarToast('error', mensajeDeError(error, 'No se pudo cambiar el estado del cliente.'));
    }
  }

  // ── Utilidades ────────────────────────────────────────────

  private mostrarToast(type: 'success' | 'error', message: string): void {
    this.avisos.mostrar(type, message);
  }
}
