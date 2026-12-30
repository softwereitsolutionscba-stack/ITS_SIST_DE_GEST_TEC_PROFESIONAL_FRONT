import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

import { FechaPipe } from '../../../../core/utils/fecha.pipe';
import { COLUMNAS_TABLERO } from '../../estados-orden';
import { WorkOrder } from '../../work-order.service';

export interface MovimientoTablero { orden: WorkOrder; columna: number; }

/** Órdenes en curso, una columna por estado. Se arrastran o se avanzan con el botón de la tarjeta. */
@Component({
  selector: 'app-tablero-ordenes',
  standalone: true,
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, FechaPipe],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="tb" cdkDropListGroup>
      @for (col of columnas; track col.titulo; let i = $index) {
        <section class="tb-col" [style.--color]="col.color" [attr.aria-label]="col.titulo">
          <h3>{{ col.titulo }} <span>{{ deColumna(i).length }}</span></h3>
          <div class="tb-lista" cdkDropList [cdkDropListData]="i" [cdkDropListSortingDisabled]="true" (cdkDropListDropped)="soltar($event)">
            @for (o of deColumna(i); track o.id) {
              <article class="tb-tarjeta" cdkDrag [cdkDragData]="o" [cdkDragDisabled]="soloLectura" [cdkDragStartDelay]="demora">
                <button type="button" class="tb-abrir" (click)="abrir.emit(o)" [title]="'Abrir orden #' + o.nro">
                  <span class="tb-nro">#{{ o.nro }}
                    @if (o.urgente) { <b class="tb-urgente">URGENTE</b> }</span>
                  <strong>{{ o.nombre }}</strong>
                  <span>{{ o.tipoEquipo }} {{ o.marca }} {{ o.modelo }}</span>
                  <span class="tb-dato">{{ nombreTecnico(o.tecnicoId) }}
                    @if (o.estado === 'En Reparación Externa') { · Externa }</span>
                  <span class="tb-dato">Entrega: {{ o.fechaEntrega | fecha:'sin definir' }}</span>
                </button>
                @if (!soloLectura && i < columnas.length - 1) {
                  <button type="button" class="tb-pasar" (click)="mover.emit({ orden: o, columna: i + 1 })">
                    Pasar a {{ columnas[i + 1].titulo }} <span class="material-symbols-outlined">arrow_forward</span></button>
                }
              </article>
            } @empty { <p class="tb-nada">Sin órdenes</p> }
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .tb { display: grid; grid-template-columns: repeat(5, minmax(210px, 1fr)); gap: 12px; padding: 16px; overflow-x: auto; font-family: 'Inter', sans-serif; }
    .tb-col { display: flex; flex-direction: column; min-width: 0; border-top: 4px solid var(--color); border-radius: 10px; background: var(--f-f1f5f9, #f1f5f9); }
    h3 { display: flex; justify-content: space-between; margin: 0; padding: 10px 12px; font-size: 14px; font-weight: 700; color: var(--t-1e293b, #1e293b); }
    h3 span { min-width: 24px; padding: 1px 8px; border-radius: 20px; background: var(--f-ffffff, #fff); text-align: center; }
    .tb-lista { flex: 1; min-height: 160px; max-height: 65vh; overflow-y: auto; padding: 0 8px 8px; }
    .tb-lista.cdk-drop-list-dragging { outline: 2px dashed var(--color); outline-offset: -3px; border-radius: 8px; }
    .tb-tarjeta { margin-bottom: 8px; border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 10px; background: var(--f-ffffff, #fff); box-shadow: 0 1px 2px #0001; cursor: grab; }
    .tb-tarjeta.cdk-drag-disabled { cursor: default; }
    .cdk-drag-placeholder { opacity: .35; }
    .tb-abrir { display: flex; flex-direction: column; gap: 3px; width: 100%; padding: 10px 12px; border: 0; background: none; color: var(--t-334155, #334155); font: 500 13px 'Inter', sans-serif; text-align: left; cursor: inherit; overflow-wrap: anywhere; }
    .tb-abrir:hover strong { text-decoration: underline; }
    .tb-nro { display: flex; justify-content: space-between; font-weight: 700; color: var(--t-00685f, #00685f); }
    .tb-urgente { padding: 1px 7px; border-radius: 20px; background: var(--f-fee2e2, #fee2e2); color: var(--t-b91c1c, #b91c1c); font-size: 11px; }
    .tb-dato { color: var(--t-64748b, #64748b); font-size: 12px; }
    .tb-pasar { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 36px; padding: 6px 12px; border: 0; border-top: 1px solid var(--b-f1f5f9, #f1f5f9); background: none; color: var(--t-00685f, #00685f); font: 600 12px 'Inter', sans-serif; cursor: pointer; }
    .tb-pasar:hover { background: var(--f-f0faf8, #f0faf8); }
    .tb-pasar .material-symbols-outlined { font-size: 18px; }
    .tb-nada { margin: 24px 0; text-align: center; color: var(--t-64748b, #64748b); font-size: 13px; }
    @media (max-width: 768px) { .tb { grid-template-columns: repeat(5, 78vw); padding: 12px; scroll-snap-type: x proximity; } .tb-col { scroll-snap-align: center; } }
  `]
})
export class TableroOrdenesComponent {
  @Input({ required: true }) ordenes: WorkOrder[] = [];
  @Input() soloLectura = false;
  @Input() nombreTecnico: (id?: number) => string = () => '';
  @Output() abrir = new EventEmitter<WorkOrder>();
  @Output() mover = new EventEmitter<MovimientoTablero>();

  readonly columnas = COLUMNAS_TABLERO;
  /** En el celular hay que mantener apretado, para poder desplazar la pantalla sin arrastrar. */
  readonly demora = { touch: 250, mouse: 0 };

  deColumna(indice: number): WorkOrder[] {
    return this.ordenes.filter(o => this.columnas[indice].estados.includes(o.estado));
  }

  soltar(evento: CdkDragDrop<number, number, WorkOrder>): void {
    if (evento.previousContainer === evento.container) return;
    this.mover.emit({ orden: evento.item.data, columna: evento.container.data });
  }
}
