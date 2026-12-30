import { alHaberNovedades } from '../../../../core/services/novedades.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { EstadoEnsamblaje, EstadoPresupuesto, Presupuesto } from '../../presupuesto.model';

type MovimientoPresupuesto = 'confirmar' | 'aceptar' | 'rechazar' | 'ensamblar' | 'reparar';

interface OpcionMovimiento {
  valor: MovimientoPresupuesto;
  etiqueta: string;
}
import { PresupuestoOrdenService } from '../../presupuesto-orden.service';
import { PresupuestosService } from '../../presupuestos.service';
import { WorkOrder, WorkOrderService } from '../../../work-order/work-order.service';
import { exportarExcel } from '../../../../core/utils/excel.utils';
import { fechaISO } from '../../../../core/utils/fechas.utils';
import { porId, Tabla } from '../../../../core/ui/tabla';
import { formatearImporte } from '../../../../core/utils/importes.utils';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { Cliente } from '../../../clientes-y-empresas/cliente.model';
import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';

@Component({
  standalone: false,
  selector: 'app-presupuesto-list',
  templateUrl: './presupuesto-list.component.html',
  styleUrls: ['./presupuesto-list.component.scss']
})
export class PresupuestoListComponent implements OnInit {
  private readonly confirmacion = inject(ConfirmacionService);

  presupuestos: Presupuesto[] = [];
  clientes: Cliente[] = [];
  busqueda = '';
  historialAbierto: number | null = null;
  soloEnsamblaje = false;
  mensaje = '';
  moverOrdenDropdownAbierto: number | null = null;
  moverPresupuestoDropdownAbierto: number | null = null;

  readonly estadosOrden: WorkOrder['estado'][] = [
    'Ingresada', 'Presupuestada', 'Aceptada',
    'En Reparación Interna', 'En Reparación Externa', 'Lista para entregar'
  ];

  private readonly etiquetasEstadoOrden: Record<WorkOrder['estado'], string> = {
    'Ingresada': 'Equipos ingresados',
    'Presupuestada': 'Equipos presupuestados',
    'Aceptada': 'Equipos aceptados',
    'En Reparación Interna': 'Equipos reparados localmente',
    'En Reparación Externa': 'Equipos tercerizados',
    'Lista para entregar': 'Equipos listos',
    'Entregada': 'Entregada',
    'Sin Reparación': 'Sin reparación',
    'Cancelada': 'Cancelada',
    'Abandonado': 'Abandonado'
  };

  private readonly iconosEstadoOrden: Partial<Record<WorkOrder['estado'], string>> = {
    'Ingresada': 'inbox',
    'Presupuestada': 'request_quote',
    'Aceptada': 'thumb_up',
    'En Reparación Interna': 'build',
    'En Reparación Externa': 'handyman',
    'Lista para entregar': 'inventory_2'
  };

  private readonly iconosMovimiento: Record<MovimientoPresupuesto, string> = {
    confirmar: 'question_answer',
    aceptar: 'thumb_up',
    rechazar: 'cancel',
    ensamblar: 'hardware',
    reparar: 'build'
  };

  constructor(
    private service: PresupuestosService,
    private presupuestoOrdenService: PresupuestoOrdenService,
    private ordenesService: WorkOrderService,
    private clientesService: ClientesYEmpresasService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    alHaberNovedades(() => this.cargar());
  }

  ngOnInit(): void {
    this.soloEnsamblaje = this.route.snapshot.queryParamMap.get('ensamblaje') === '1';
    this.cargar();
  }

  cargar(): void {
    this.clientes = this.clientesService.getAll();
    this.presupuestos = this.service.getAll().sort((a, b) => b.nro - a.nro);
  }

  /** Quita acentos para que "Ana" también encuentre "ANA" o "án". */
  private normalizar(texto: string): string {
    return (texto ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  /** Todos los datos por los que se puede buscar un presupuesto. */
  private textoBusqueda(p: Presupuesto): string {
    const cliente = [p.nombre, p.apellido ?? ''].filter(Boolean).join(' ');
    return this.normalizar([
      `presupuesto ${p.nro}`, `presupuesto #${p.nro}`, `#${p.nro}`, String(p.nro),
      cliente, p.nombre, p.apellido ?? '',
      p.clienteId != null ? `cliente ${p.clienteId}` : '',
      p.clienteId != null ? `cliente #${p.clienteId}` : '',
      `telefono ${p.telefono ?? ''}`, p.telefono ?? '',
      `dni ${p.dni ?? ''}`, p.dni ?? '',
      p.email ?? '',
      p.ordenNro ? `orden ${p.ordenNro}` : '',
      p.ordenReparacionNro ? `reparacion ${p.ordenReparacionNro}` : '',
      p.tipo
    ].join(' '));
  }

  readonly porId = porId;
  readonly tabla = new Tabla<Presupuesto>({
    nro: p => p.nro, fecha: p => fechaISO(p.fecha), cliente: p => p.nombre, tipo: p => p.tipo, orden: p => p.ordenNro ?? p.ordenReparacionNro,
    valor: p => p.sinCosto ? 0 : p.costo, validez: p => p.dias, estado: p => p.estado, historial: p => this.ultimoEvento(p)
  }, 'nro', true);

  get filas(): Presupuesto[] {
    return this.tabla.ver(this.filtrados, this.busqueda, this.soloEnsamblaje);
  }

  nuevo(): void {
    this.router.navigate(['/presupuestos/nuevo']);
  }

  /** Descarga lo que se está viendo: respeta los filtros y el orden, con todas las páginas. */
  exportar(): void {
    exportarExcel('Presupuestos', [
      { titulo: 'N°', valor: p => p.nro, tipo: 'numero' },
      { titulo: 'Fecha', valor: p => p.fecha, tipo: 'fecha' },
      { titulo: 'Cliente', valor: p => p.nombre },
      { titulo: 'DNI', valor: p => p.dni },
      { titulo: 'Teléfono', valor: p => p.telefono },
      { titulo: 'Tipo', valor: p => p.tipo },
      { titulo: 'Detalle', valor: p => p.detalle },
      { titulo: 'Orden', valor: p => p.ordenNro ?? p.ordenReparacionNro, tipo: 'numero' },
      { titulo: 'Valor', valor: p => p.sinCosto ? 0 : p.costo, tipo: 'importe' },
      { titulo: 'Validez (días)', valor: p => p.dias || null, tipo: 'numero' },
      { titulo: 'Estado', valor: p => p.estado }
    ], this.tabla.ordenada(this.filtrados));
  }

  get filtrados(): Presupuesto[] {
    const base = this.soloEnsamblaje
      ? this.presupuestos.filter(p =>
          p.estadoEnsamblaje === 'Pendiente' || p.estadoEnsamblaje === 'En ensamblaje')
      : this.presupuestos;
    const texto = this.normalizar(this.busqueda.trim());
    if (!texto) return base;
    const soloDigitos = texto.replace(/\D/g, '');
    const esSoloDigitos = /^\d+$/.test(texto);

    return base.filter(p => {
      const completo = this.textoBusqueda(p);
      if (completo.includes(texto)) return true;
      if (!soloDigitos) return false;

      if (esSoloDigitos) {
        // Un número suelto debe coincidir con el dato completo, no con un
        // carácter dentro del teléfono o del DNI.
        const identificadores = [
          String(p.nro),
          p.clienteId != null ? String(p.clienteId) : '',
          p.telefono ?? '',
          p.dni ?? '',
          p.ordenNro ? String(p.ordenNro) : '',
          p.ordenReparacionNro ? String(p.ordenReparacionNro) : ''
        ].filter(Boolean);
        return identificadores.some(v => v === soloDigitos || v.startsWith(soloDigitos));
      }

      // Permite buscar teléfonos con o sin espacios, guiones o paréntesis.
      // Se limita a cadenas largas para que un número suelto no coincida
      // con un dígito cualquiera del teléfono o del DNI.
      return soloDigitos.length >= 6 && completo.replace(/\D/g, '').includes(soloDigitos);
    });
  }

  formatearImporte(valor: number | null | undefined): string {
    return formatearImporte(valor);
  }

  valor(p: Presupuesto): string {
    if (p.sinCosto) return 'Sin costo';
    return p.costo ? `$ ${formatearImporte(p.costo)}` : 'Sin importe';
  }

  estadoClase(estado: string): string {
    const slug = estado.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `pl-estado--${slug}`;
  }

  /** Etiqueta del siguiente paso del armado, o null si no corresponde. */
  accionEnsamblaje(p: Presupuesto): string | null {
    if (!p.estadoEnsamblaje) return p.estado === 'Aceptado' ? 'Mover a ensamblar' : null;
    if (p.estadoEnsamblaje === 'Pendiente') return 'Iniciar ensamblaje';
    if (p.estadoEnsamblaje === 'En ensamblaje') return 'Marcar ensamblado';
    return null;
  }

  async moverAEnsamblar(p: Presupuesto, confirmar: boolean = true): Promise<void> {
    const accion = this.accionEnsamblaje(p);
    if (!accion) return;
    const estado: EstadoEnsamblaje = !p.estadoEnsamblaje ? 'Pendiente'
      : p.estadoEnsamblaje === 'Pendiente' ? 'En ensamblaje' : 'Ensamblado';
    if (confirmar && !await this.confirmacion.preguntar({ titulo: `¿${accion}?`, nombre: `Presupuesto #${p.nro} · ${p.nombre}` })) return;
    await this.service.moverAEnsamblar(p.id, estado);
    this.cargar();
  }

  /** El armado aplica a ventas de equipos o a líneas de equipo (por ejemplo, una PC). */
  esVentaEquipo(p: Presupuesto): boolean {
    return p.tipo === 'Venta de equipo nuevo'
      || (p.items ?? []).some(item => item.tipo === 'Equipo');
  }

  esReparacion(p: Presupuesto): boolean {
    return p.tipo === 'Reparación' || (p.tipo === 'Otro' && !this.esVentaEquipo(p));
  }

  /** Pasos disponibles para mover el presupuesto a la tarjeta/estado que corresponda. */
  opcionesMovimiento(p: Presupuesto): OpcionMovimiento[] {
    const opciones: OpcionMovimiento[] = [];
    if (p.estado === 'Pendiente' || p.estado === 'Rechazado') {
      opciones.push({ valor: 'confirmar', etiqueta: 'Presupuesto a confirmar' });
    }
    if (p.estado !== 'Aceptado') {
      opciones.push({ valor: 'aceptar', etiqueta: 'Aceptado' });
    }
    if (p.estado !== 'Rechazado') {
      opciones.push({ valor: 'rechazar', etiqueta: 'Rechazado' });
    }
    if (this.esVentaEquipo(p) && p.estadoEnsamblaje !== 'Ensamblado') {
      opciones.push({
        valor: 'ensamblar',
        etiqueta: this.accionEnsamblaje(p) ?? 'Equipos a ensamblar'
      });
    }
    if (this.esReparacion(p) && (p.estado === 'Aceptado' || !p.ordenReparacionId)) {
      opciones.push({
        valor: 'reparar',
        etiqueta: p.ordenReparacionId ? 'Reparación interna' : 'Equipos a reparar'
      });
    }
    return opciones;
  }

  iconoMovimiento(valor: MovimientoPresupuesto): string {
    return this.iconosMovimiento[valor] ?? 'arrow_forward';
  }

  claseMovimiento(valor: MovimientoPresupuesto): string {
    return `mo-mov--${valor}`;
  }

  toggleMoverPresupuesto(p: Presupuesto): void {
    this.moverPresupuestoDropdownAbierto = this.moverPresupuestoDropdownAbierto === p.id ? null : p.id;
  }

  async moverA(p: Presupuesto, valor: MovimientoPresupuesto): Promise<void> {
    this.moverPresupuestoDropdownAbierto = null;
    if (!valor) return;

    const etiqueta = this.opcionesMovimiento(p).find(op => op.valor === valor)?.etiqueta ?? valor;
    if (!await this.confirmacion.preguntar({ titulo: `¿Mover a «${etiqueta}»?`, nombre: `Presupuesto #${p.nro} · ${p.nombre}`, aceptar: 'Mover' })) return;

    this.mensaje = '';
    if (valor === 'ensamblar') {
      await this.moverAEnsamblar(p, false);
      this.mensaje = `Presupuesto #${p.nro} movido a equipos a ensamblar.`;
      return;
    }
    if (valor === 'reparar') {
      if (p.ordenReparacionId) {
        await this.moverOrdenA(p, 'En Reparación Interna');
        this.mensaje = `Orden #${p.ordenReparacionNro} movida a reparación interna.`;
        return;
      }
      await this.service.cambiarEstado(p.id, 'Aceptado');
      const orden = await this.presupuestoOrdenService.convertir(this.service.getById(p.id)!);
      this.mensaje = orden
        ? `Presupuesto #${p.nro} movido a equipos a reparar (orden #${orden.nro}).`
        : `Presupuesto #${p.nro} aceptado para reparación.`;
      this.cargar();
      return;
    }

    const estado: EstadoPresupuesto = valor === 'confirmar' ? 'Presupuesto a confirmar'
      : valor === 'aceptar' ? 'Aceptado' : 'Rechazado';
    await this.service.cambiarEstado(p.id, estado);
    if (estado === 'Aceptado' && this.esReparacion(p)) {
      await this.presupuestoOrdenService.convertir(this.service.getById(p.id)!);
    }
    this.mensaje = `Presupuesto #${p.nro} movido a «${etiqueta}».`;
    this.cargar();
  }

  ordenVinculada(p: Presupuesto): WorkOrder | undefined {
    return p.ordenReparacionId ? this.ordenesService.getById(p.ordenReparacionId) : undefined;
  }

  /** Indica si el presupuesto vino vinculado desde una orden de trabajo. */
  presupuestoVinculadoAOrden(p: Presupuesto): boolean {
    return p.ordenId != null || p.ordenNro != null;
  }

  /** Orden de trabajo de origen, si sigue existiendo. */
  ordenOrigen(p: Presupuesto): WorkOrder | undefined {
    return p.ordenId != null ? this.ordenesService.getById(p.ordenId) : undefined;
  }

  /** Número de la orden vinculada (guardado o resuelto). */
  ordenOrigenNro(p: Presupuesto): number | string {
    return p.ordenNro ?? this.ordenOrigen(p)?.nro ?? '—';
  }

  abrirOrdenOrigen(p: Presupuesto): void {
    const orden = this.ordenOrigen(p);
    if (orden) this.router.navigate(['/ordenes', orden.id, 'editar']);
  }

  etiquetaEstadoOrden(estado: WorkOrder['estado']): string {
    return this.etiquetasEstadoOrden[estado] ?? estado;
  }

  iconoEstadoOrden(estado: WorkOrder['estado']): string {
    return this.iconosEstadoOrden[estado] ?? 'arrow_forward';
  }

  claseEstadoOrden(estado: WorkOrder['estado']): string {
    return `mo-estado--${estado
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  }

  toggleMoverOrden(p: Presupuesto): void {
    this.moverOrdenDropdownAbierto = this.moverOrdenDropdownAbierto === p.id ? null : p.id;
  }

  /** Mueve la orden de reparación vinculada a la tarjeta/estado elegido. */
  async moverOrdenA(p: Presupuesto, estado: WorkOrder['estado']): Promise<void> {
    this.moverOrdenDropdownAbierto = null;
    if (!estado || !this.estadosOrden.includes(estado)) return;

    const orden = this.ordenVinculada(p);
    if (!orden) return;
    if (orden.estado === estado) {
      this.mensaje = `La orden #${orden.nro} ya está en «${this.etiquetaEstadoOrden(estado)}».`;
      return;
    }
    if (!await this.confirmacion.preguntar({
      titulo: `¿Mover a «${this.etiquetaEstadoOrden(estado)}»?`, nombre: `Orden #${orden.nro} (presupuesto #${p.nro})`, aceptar: 'Mover'
    })) return;

    const ahora = new Date().toISOString();
    await this.ordenesService.update(orden.id, {
      estado,
      historial: [
        ...(orden.historial ?? []),
        { fecha: ahora, usuario: 'Sistema', de: orden.estado, a: estado }
      ]
    });
    await this.service.registrarEvento(
      p.id,
      'Orden de reparación movida',
      `Orden #${orden.nro} → ${this.etiquetaEstadoOrden(estado)}`
    );
    this.mensaje = `Orden #${orden.nro} movida a «${this.etiquetaEstadoOrden(estado)}».`;
    this.cargar();
  }

  verTodos(): void {
    this.router.navigate(['/presupuestos']);
  }

  abrirHistorial(p: Presupuesto): void {
    this.historialAbierto = this.historialAbierto === p.id ? null : p.id;
  }

  ultimoEvento(p: Presupuesto): string {
    const historial = p.historial ?? [];
    return historial.length ? historial[historial.length - 1].evento : 'Generado';
  }

  fechaEvento(fecha: string): string {
    return new Date(fecha).toLocaleString('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  async convertirEnOrden(p: Presupuesto): Promise<void> {
    if (!await this.confirmacion.preguntar({
      titulo: '¿Convertir en una orden de reparación?', nombre: `Presupuesto #${p.nro} · ${p.nombre}`, aceptar: 'Convertir'
    })) return;
    const orden = await this.presupuestoOrdenService.convertir(p);
    if (!orden) return;
    this.cargar();
    this.router.navigate(['/ordenes', orden.id, 'editar']);
  }

  async verImprimir(p: Presupuesto): Promise<void> {
    await this.service.registrarEvento(p.id, 'Vista previa / impresión');
    this.cargar();
    this.router.navigate(['/presupuestos', p.id, 'imprimir']);
  }

  /** Abre el presupuesto para verlo, sin ir a editar. */
  verPresupuesto(p: Presupuesto): void {
    this.router.navigate(['/presupuestos', p.id, 'imprimir']);
  }

  clienteDePresupuesto(p: Presupuesto): Cliente | undefined {
    if (p.clienteId) return this.clientes.find(c => c.id === p.clienteId);
    const nombre = `${p.nombre ?? ''} ${p.apellido ?? ''}`.trim().toLowerCase();
    return this.clientes.find(c =>
      c.nombre?.trim().toLowerCase() === nombre ||
      (!!p.telefono && c.telefono === p.telefono)
    );
  }

  clienteBloqueado(p: Presupuesto): boolean {
    return this.clienteDePresupuesto(p)?.activo === false;
  }

  async toggleBloqueoCliente(p: Presupuesto): Promise<void> {
    const cliente = this.clienteDePresupuesto(p);
    if (!cliente) {
      this.mensaje = 'Este presupuesto no tiene un cliente registrado.';
      return;
    }
    try {
      await this.clientesService.update(cliente.id, { activo: !cliente.activo });
      cliente.activo = !cliente.activo;
      this.clientes = this.clientesService.getAll();
      this.mensaje = cliente.activo ? 'Cliente activado.' : 'Cliente bloqueado.';
    } catch {
      this.mensaje = 'No se pudo cambiar el estado del cliente.';
    }
  }

  async compartirWhatsApp(p: Presupuesto): Promise<void> {
    const nombre = p.nombre?.trim() || 'cliente';
    const mensaje = this.service.mensajeParaCliente(p, nombre);
    await this.service.registrarEvento(p.id, 'Enviado por WhatsApp');
    this.cargar();
    window.open(linkWhatsApp(p.telefono, mensaje), '_blank');
  }

  async eliminar(p: Presupuesto): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar este presupuesto?', `Presupuesto #${p.nro} · ${p.nombre}`)) return;
    await this.service.delete(p.id);
    this.mensaje = `Presupuesto #${p.nro} eliminado.`;
    this.cargar();
  }
}
