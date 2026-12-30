import { alHaberNovedades } from '../../../core/services/novedades.service';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ChartConfiguration, ChartType } from 'chart.js';
import { WorkOrderService, WorkOrder } from '../../../modules/work-order/work-order.service';
import { TecnicosService } from '../../../modules/tecnicos/tecnicos.service';
import { Presupuesto } from '../../../modules/presupuestos/presupuesto.model';
import { PresupuestosService } from '../../../modules/presupuestos/presupuestos.service';
import { cobradoEntre, pendienteDeCobro } from '../../../modules/work-order/pagos.utils';
import { AuthService } from '../../services/auth.service';
import { hoyISO } from '../../utils/fechas.utils';
import { formatearImporte } from '../../utils/importes.utils';
import { APP_EMPRESA } from '../../version';

const ESTADOS_ACTIVOS_TERCERIZADOS: WorkOrder['estado'][] = [
  'Ingresada', 'Presupuestada', 'Aceptada', 'En Reparación Interna', 'En Reparación Externa', 'Lista para entregar'
];

export interface EstadoInfo {
  label: string;
  icon: string;
  cardClass: string;
  badgeClass: string;
  color: string;
  activo: boolean;
}

export const ESTADOS_CONFIG: Record<WorkOrder['estado'], EstadoInfo> = {
  'Ingresada':             { label: 'Equipos ingresados',            icon: 'inbox',             cardClass: 'stat-card--blue',     badgeClass: 'badge--blue',   color: '#3b82f6', activo: true  },
  'Presupuestada':         { label: 'Equipos presupuestados',        icon: 'request_quote',     cardClass: 'stat-card--amber',    badgeClass: 'badge--amber',  color: '#f59e0b', activo: true  },
  'Aceptada':              { label: 'Equipos aceptados',             icon: 'thumb_up',          cardClass: 'stat-card--purple',   badgeClass: 'badge--purple', color: '#7c3aed', activo: true  },
  'En Reparación Interna': { label: 'Equipos reparados localmente',  icon: 'build',             cardClass: 'stat-card--orange',   badgeClass: 'badge--orange', color: '#f97316', activo: true  },
  'En Reparación Externa': { label: 'Equipos tercerizados',          icon: 'handyman',          cardClass: 'stat-card--red-soft', badgeClass: 'badge--cyan',   color: '#0891b2', activo: true  },
  'Lista para entregar':                 { label: 'Equipos listos',  icon: 'inventory_2',       cardClass: 'stat-card--teal',     badgeClass: 'badge--teal',   color: '#00685f', activo: true  },
  'Entregada':             { label: 'Entregada',      icon: 'check_circle',      cardClass: 'stat-card--green',    badgeClass: 'badge--green',  color: '#22c55e', activo: false },
  'Sin Reparación':        { label: 'Sin Reparación', icon: 'cancel',            cardClass: 'stat-card--gray',     badgeClass: 'badge--gray',   color: '#64748b', activo: false },
  'Cancelada':             { label: 'Cancelada',      icon: 'do_not_disturb_on', cardClass: 'stat-card--red',      badgeClass: 'badge--red',    color: '#ef4444', activo: false },
  'Abandonado':            { label: 'Abandonado',     icon: 'flag',              cardClass: 'stat-card--red',      badgeClass: 'badge--red',    color: '#7c2d12', activo: false },
};

const ORDEN_ESTADOS: WorkOrder['estado'][] = [
  'Ingresada', 'Presupuestada', 'Aceptada',
  'En Reparación Interna', 'En Reparación Externa',
  'Lista para entregar', 'Entregada', 'Sin Reparación', 'Cancelada', 'Abandonado',
];

@Component({
  standalone: false,
  templateUrl: 'dashboard.component.html',
  styleUrls: ['dashboard.component.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {
  orders: WorkOrder[] = [];
  recentOrders: WorkOrder[] = [];
  ensamblajes: Presupuesto[] = [];
  horaActual = signal(new Date());
  private relojTimer?: number;

  statsPerEstado: { estado: WorkOrder['estado']; count: number; info: EstadoInfo }[] = [];
  statsCards: { estado: WorkOrder['estado']; count: number; info: EstadoInfo }[] = [];
  totalOrdenes = 0;
  /** Solo para quienes tienen permiso de Reportes. */
  ingresos: { titulo: string; importe: string; ayuda: string; icono: string }[] = [];

  statusChartData: ChartConfiguration['data'] = { datasets: [{ data: [] }], labels: [] };
  statusChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { padding: 16, font: { size: 12, family: 'Inter' } } },
      tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed} órdenes` } }
    }
  };
  statusChartType: ChartType = 'doughnut';

  constructor(
    private workOrderService: WorkOrderService,
    private tecnicosService: TecnicosService,
    private presupuestosService: PresupuestosService,
    private router: Router,
    private authService: AuthService
  ) {
    alHaberNovedades(() => this.leer());
  }

  ngOnInit(): void {
    this.actualizarHora();
    this.relojTimer = window.setInterval(() => this.actualizarHora(), 1000);
    this.leer();
  }

  private leer(): void {
    this.orders = this.workOrderService.getAll();
    this.ensamblajes = this.presupuestosService.getParaEnsamblar();
    this.calcStats();
    this.totalOrdenes = this.statsPerEstado.reduce((sum, s) => sum + s.count, 0);
    const tercerizadosCount = this.calcTercerizadosActivos();
    this.statsCards = this.statsPerEstado.map(s =>
      s.estado === 'En Reparación Externa' ? { ...s, count: tercerizadosCount } : s
    );
    this.buildChart();
    if (this.authService.tienePermiso('reportes')) this.calcularIngresos();
    this.recentOrders = [...this.orders]
      .filter(o => ESTADOS_CONFIG[o.estado]?.activo)
      .sort((a, b) => b.nro - a.nro) // los id son al azar: no indican el orden de carga
      .slice(0, 10);
  }

  ngOnDestroy(): void {
    if (this.relojTimer !== undefined) {
      window.clearInterval(this.relojTimer);
      this.relojTimer = undefined;
    }
  }

  private actualizarHora(): void {
    // Angular 21 usa detección zoneless: una signal programa una sola refresca
    // de las vistas que la leen, sin marcar manualmente el ciclo de cambios.
    this.horaActual.set(new Date());
  }

  /** Empresa mostrada en el encabezado del Inicio. */
  readonly empresa = APP_EMPRESA;

  /** Saludo según la hora del día; la empresa se muestra junto a él en la plantilla. */
  get saludoEmpresa(): string {
    const hora = this.horaActual().getHours();
    return hora < 12 ? 'Buen día' : hora < 20 ? 'Buenas tardes' : 'Buenas noches';
  }

  get horaFormateada(): string {
    return this.horaActual().toLocaleTimeString('es-AR', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    });
  }

  private calcStats(): void {
    const counts = this.orders.reduce((acc, o) => {
      acc[o.estado] = (acc[o.estado] || 0) + 1;
      return acc;
    }, {} as Partial<Record<WorkOrder['estado'], number>>);

    this.statsPerEstado = ORDEN_ESTADOS
      .filter(estado => ESTADOS_CONFIG[estado].activo)
      .map(estado => ({
        estado,
        count: counts[estado] ?? 0,
        info: ESTADOS_CONFIG[estado],
      }));
  }

  private calcTercerizadosActivos(): number {
    const externos = new Set(
      this.tecnicosService.getAll().filter(t => t.tipo === 'externo').map(t => t.id)
    );
    return this.orders.filter(o =>
      o.tecnicoId != null && externos.has(o.tecnicoId) && ESTADOS_ACTIVOS_TERCERIZADOS.includes(o.estado)
    ).length;
  }

  private calcularIngresos(): void {
    const hoy = hoyISO();
    const pesos = (n: number) => `$ ${formatearImporte(n)}`;
    this.ingresos = [
      { titulo: 'Cobrado hoy', importe: pesos(cobradoEntre(this.orders, hoy, hoy)), ayuda: 'Señas y pagos de hoy', icono: 'today' },
      { titulo: 'Cobrado este mes', importe: pesos(cobradoEntre(this.orders, hoy.slice(0, 8) + '01', hoy)), ayuda: 'Desde el día 1', icono: 'calendar_month' },
      { titulo: 'Pendiente de cobro', importe: pesos(pendienteDeCobro(this.orders)), ayuda: 'Saldo de los trabajos aceptados', icono: 'hourglass_top' }
    ];
  }

  abrirOrden(orden: WorkOrder): void {
    this.router.navigate(['/ordenes', orden.id, 'editar']);
  }

  private buildChart(): void {
    const entries = this.statsPerEstado.filter(s => s.count > 0);
    this.statusChartData = {
      datasets: [{
        data: entries.map(s => s.count),
        backgroundColor: entries.map(s => s.info.color),
        borderWidth: 2,
        borderColor: '#fff',
      }],
      labels: entries.map(s => s.info.label),
    };
  }

  irAOrdenes(estado: WorkOrder['estado']): void {
    if (estado === 'En Reparación Externa') {
      this.router.navigate(['/tercerizados']);
      return;
    }
    this.router.navigate(['/ordenes'], { queryParams: { estado } });
  }

  irAOrdenesActivas(): void {
    const estados = this.statsPerEstado.map(s => s.estado);
    this.router.navigate(['/ordenes'], { queryParams: { estado: estados } });
  }

  irAEnsamblajes(): void {
    this.router.navigate(['/presupuestos'], { queryParams: { ensamblaje: 1 } });
  }

  badgeClass(estado: string): string {
    return ESTADOS_CONFIG[estado as WorkOrder['estado']]?.badgeClass ?? 'badge--gray';
  }
}
