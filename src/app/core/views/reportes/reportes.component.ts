import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { PresupuestosService } from '../../../modules/presupuestos/presupuestos.service';
import { TecnicosService } from '../../../modules/tecnicos/tecnicos.service';
import { WorkOrder, WorkOrderService } from '../../../modules/work-order/work-order.service';
import { alHaberNovedades } from '../../services/novedades.service';
import { hoyISO } from '../../utils/fechas.utils';
import { formatearImporte } from '../../utils/importes.utils';
import { BarrasComponent } from './barras.component';
import { calcularReporte, Reporte } from './reportes.utils';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [FormsModule, RouterLink, BarrasComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="rep">
      <header>
        <div>
          <h2><span class="material-symbols-outlined">bar_chart</span> Reportes</h2>
          <p>Cómo viene trabajando el taller en el período que elijas.</p>
        </div>
        <button type="button" class="btn-solid btn-solid--orange" routerLink="/dashboard">
          <span class="material-symbols-outlined">arrow_back</span> Volver al inicio</button>
      </header>

      <div class="rep-filtros">
        @for (p of periodos; track p.nombre) {
          <button type="button" [class.activo]="p.desde === desde && p.hasta === hasta" [attr.aria-pressed]="p.desde === desde && p.hasta === hasta"
            (click)="elegir(p.desde, p.hasta)">{{ p.nombre }}</button>
        }
        <label>Desde <input type="date" [(ngModel)]="desde" (ngModelChange)="calcular()" [max]="hasta" /></label>
        <label>Hasta <input type="date" [(ngModel)]="hasta" (ngModelChange)="calcular()" [min]="desde" /></label>
      </div>

      <div class="rep-numeros">
        <div><span>Equipos ingresados</span><strong>{{ r.ingresadas }}</strong></div>
        <div><span>Reparaciones terminadas</span><strong>{{ r.terminadas }}</strong></div>
        <div><span>Días promedio de reparación</span><strong>{{ promedio }}</strong><small>Desde el ingreso hasta que queda lista</small></div>
        <div><span>Presupuestos aceptados</span><strong>{{ aceptados }}</strong><small>{{ r.aceptados }} de {{ r.presupuestados }}</small></div>
        <div><span>Cobrado</span><strong>$ {{ importe(r.cobrado) }}</strong><small>Señas y pagos registrados</small></div>
      </div>

      <div class="rep-graficos">
        <app-barras titulo="Reparaciones por técnico" ayuda="Equipos que quedaron listos en el período" [datos]="r.porTecnico"></app-barras>
        <app-barras titulo="Equipos más frecuentes" ayuda="Equipos ingresados, por tipo" [datos]="r.porTipo"></app-barras>
        <app-barras titulo="Marcas más frecuentes" ayuda="Equipos ingresados, por marca" [datos]="r.porMarca"></app-barras>
        <app-barras titulo="Cobrado por medio de pago" ayuda="La seña cuenta el día que ingresó el equipo" [datos]="r.porMedio" [enPesos]="true"></app-barras>
      </div>
    </div>
  `,
  styles: [`
    .rep { font-family: 'Inter', sans-serif; color: var(--t-1e293b, #1e293b); }
    header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }
    h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 24px; font-weight: 700; }
    h2 .material-symbols-outlined { color: var(--t-00685f, #00685f); font-size: 28px; }
    header p { margin: 4px 0 0; color: var(--t-64748b, #64748b); font-size: 14px; }
    .rep-filtros { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 18px; }
    .rep-filtros button { min-height: 40px; padding: 8px 14px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 20px; background: var(--f-ffffff, #fff); color: var(--t-334155, #334155); font: 600 13px 'Inter', sans-serif; cursor: pointer; }
    .rep-filtros button.activo { border-color: var(--b-00685f, #00685f); background: #00685f; color: #fff; }
    .rep-filtros label { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 13px; font-weight: 600; color: var(--t-475569, #475569); }
    .rep-filtros input { min-height: 40px; padding: 6px 10px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 8px; background: var(--f-ffffff, #fff); font: 500 13px 'Inter', sans-serif; }
    .rep-numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .rep-numeros div { display: flex; flex-direction: column; gap: 4px; padding: 16px 18px; border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 12px; background: var(--f-ffffff, #fff); }
    .rep-numeros span { font-size: 13px; color: var(--t-475569, #475569); }
    .rep-numeros strong { font-size: 28px; line-height: 1.15; white-space: nowrap; }
    .rep-numeros small { font-size: 12px; color: var(--t-64748b, #64748b); }
    .rep-graficos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 16px; }
  `]
})
export class ReportesComponent implements OnInit {
  desde = '';
  hasta = '';
  r!: Reporte;
  readonly periodos: { nombre: string; desde: string; hasta: string }[];

  constructor(
    private readonly ordenes: WorkOrderService,
    private readonly presupuestos: PresupuestosService,
    private readonly tecnicos: TecnicosService
  ) {
    alHaberNovedades(() => this.calcular());
    const hoy = hoyISO();
    const [anio, mes] = hoy.split('-').map(Number);
    const iso = (a: number, m: number, d: number) => new Date(Date.UTC(a, m, d)).toISOString().slice(0, 10);
    this.periodos = [
      { nombre: 'Este mes',   desde: iso(anio, mes - 1, 1), hasta: hoy },
      { nombre: 'Mes pasado', desde: iso(anio, mes - 2, 1), hasta: iso(anio, mes - 1, 0) },
      { nombre: 'Este año',   desde: iso(anio, 0, 1),       hasta: hoy },
      { nombre: 'Todo',       desde: '',                    hasta: '' }
    ];
  }

  ngOnInit(): void {
    this.elegir(this.periodos[0].desde, this.periodos[0].hasta);
  }

  elegir(desde: string, hasta: string): void {
    this.desde = desde;
    this.hasta = hasta;
    this.calcular();
  }

  calcular(): void {
    const nombres = new Map(this.tecnicos.getAll().map(t => [t.id, t.nombre]));
    const ordenes: WorkOrder[] = this.ordenes.getAll();
    this.r = calcularReporte(ordenes, this.presupuestos.getAll(), id => nombres.get(id!) ?? 'Técnico eliminado', this.desde, this.hasta);
  }

  get promedio(): string { return this.r.diasPromedio === null ? '—' : this.r.diasPromedio.toLocaleString('es-AR'); }
  get aceptados(): string { return this.r.presupuestados ? `${Math.round(this.r.aceptados / this.r.presupuestados * 100)}%` : '—'; }
  importe(n: number): string { return formatearImporte(n); }
}
