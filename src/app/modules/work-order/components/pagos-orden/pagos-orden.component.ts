import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';

import { mensajeDeError } from '../../../../core/datos/api.service';
import { AvisosService } from '../../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';
import { hoyISO } from '../../../../core/utils/fechas.utils';
import { formatearImporte, formatearImporteEnCurso, normalizarImporte } from '../../../../core/utils/importes.utils';
import { MEDIOS_PAGO, totalPagado } from '../../pagos.utils';
import { Pago, WorkOrder, WorkOrderService } from '../../work-order.service';

/**
 * Pagos de una orden ya guardada. Se guardan al instante, aparte del formulario:
 * por eso no usa ngModel ni toca los cambios que se estén haciendo en la orden.
 */
@Component({
  selector: 'app-pagos-orden',
  standalone: true,
  imports: [FechaPipe],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="po-resumen">
      <div><span>Seña</span><strong>$ {{ importe(orden.sena) }}</strong></div>
      <div><span>Pagado</span><strong>$ {{ importe(pagado) }}</strong></div>
      <div class="po-saldo" [class.po-saldo--cero]="saldo === 0"><span>Falta cobrar</span><strong>$ {{ importe(saldo) }}</strong></div>
    </div>

    @if (orden.pagos?.length) {
      <ul class="po-lista">
        @for (p of orden.pagos; track p.id) {
          <li>
            <strong>$ {{ importe(p.importe) }}</strong>
            <span>{{ p.medio }}</span>
            <span>{{ p.fecha | fecha }}</span>
            <span class="po-quien">Cobró {{ p.usuario }}</span>
            <button type="button" class="po-quitar" (click)="quitar(p)" title="Eliminar pago" aria-label="Eliminar pago">
              <span class="material-symbols-outlined">delete</span></button>
          </li>
        }
      </ul>
    } @else {
      <p class="po-nada">Todavía no se registraron pagos.</p>
    }

    @if (abierto()) {
      <div class="po-form" (keydown.enter)="conEnter($event)">
        <label>Importe
          <input #monto type="text" inputmode="decimal" autocomplete="off" placeholder="Ej: 20.000" [value]="texto()"
            (input)="escribir(monto)" /></label>
        <label>Medio de pago
          <select class="select-moderno" (change)="medio = $any($event.target).value">
            @for (m of medios; track m) { <option [value]="m" [selected]="m === medio">{{ m }}</option> }
          </select></label>
        <label>Fecha
          <input type="date" [max]="hoy" [value]="fecha" (change)="fecha = $any($event.target).value" /></label>
        <div class="po-botones">
          <button type="button" class="btn-solid btn-solid--green" (click)="guardar()" [disabled]="guardando()">
            <span class="material-symbols-outlined">save</span> Guardar pago</button>
          <button type="button" class="btn-solid btn-solid--red" (click)="abierto.set(false)">Cancelar</button>
        </div>
      </div>
    } @else {
      <button type="button" class="btn-solid btn-solid--green" (click)="abrir()">
        <span class="material-symbols-outlined">payments</span> Registrar pago</button>
    }
  `,
  styles: [`
    :host { display: block; font: 500 13px 'Inter', sans-serif; color: var(--t-334155, #334155); }
    .po-resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
    .po-resumen div { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 10px; background: var(--f-f8fafc, #f8fafc); }
    .po-resumen span { font-size: 12px; color: var(--t-64748b, #64748b); }
    .po-resumen strong { font-size: 16px; }
    .po-resumen .po-saldo { border-color: var(--b-fcd9a4, #fcd9a4); background: var(--f-fff8ec, #fff8ec); }
    .po-resumen .po-saldo--cero { border-color: var(--b-bbf7d0, #bbf7d0); background: var(--f-f0fdf4, #f0fdf4); }
    .po-lista { margin: 0 0 14px; padding: 0; list-style: none; }
    .po-lista li { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 14px; padding: 8px 0; border-bottom: 1px solid var(--b-f1f5f9, #f1f5f9); }
    .po-quien { color: var(--t-64748b, #64748b); }
    .po-quitar { margin-left: auto; padding: 4px; border: 0; background: none; color: var(--t-b91c1c, #b91c1c); cursor: pointer; }
    .po-quitar .material-symbols-outlined { font-size: 20px; }
    .po-nada { margin: 0 0 14px; color: var(--t-64748b, #64748b); }
    .po-form { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; padding: 14px; border: 1px solid var(--b-cbe6e1, #cbe6e1); border-radius: 10px; background: var(--f-f6fbfa, #f6fbfa); }
    .po-form label { display: flex; flex-direction: column; gap: 5px; margin: 0; font-weight: 600; min-width: 0; }
    .po-form input, .po-form select { width: 100%; min-height: 40px; padding: 8px 10px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 8px; background-color: var(--f-ffffff, #fff); font: 500 14px 'Inter', sans-serif; }
    .po-botones { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px; }
    @media (max-width: 640px) { .po-form { grid-template-columns: 1fr; } .po-resumen strong { font-size: 14px; } }
  `]
})
export class PagosOrdenComponent {
  private readonly ordenes = inject(WorkOrderService);
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);

  @Input({ required: true }) orden!: WorkOrder;
  /** Lo que hay que cobrar antes de contar los pagos, según lo que muestra el formulario. */
  @Input() aCobrar = 0;
  @Output() cambio = new EventEmitter<WorkOrder>();

  readonly medios = MEDIOS_PAGO;
  readonly abierto = signal(false);
  readonly guardando = signal(false);
  readonly texto = signal('');
  readonly hoy = hoyISO();
  medio: string = MEDIOS_PAGO[0];
  fecha = this.hoy;

  get pagado(): number { return totalPagado(this.orden); }
  get saldo(): number { return Math.max(0, Math.round((this.aCobrar - this.pagado) * 100) / 100); }

  importe(valor?: number): string { return formatearImporte(valor ?? 0); }

  /** Propone el saldo completo, que es lo más común. */
  abrir(): void {
    this.texto.set(this.saldo ? formatearImporte(this.saldo) : '');
    this.medio = MEDIOS_PAGO[0];
    this.fecha = this.hoy;
    this.abierto.set(true);
  }

  escribir(campo: HTMLInputElement): void {
    this.texto.set(formatearImporteEnCurso(campo.value));
    campo.value = this.texto();
  }

  /** Enter guarda el pago, no la orden. */
  conEnter(evento: Event): void {
    if ((evento.target as HTMLElement).tagName === 'BUTTON') return;
    evento.preventDefault();
    void this.guardar();
  }

  async guardar(): Promise<void> {
    if (this.guardando()) return;
    const importe = normalizarImporte(this.texto());
    if (!importe || importe <= 0) return this.avisos.mostrar('error', 'Ingresá el importe del pago.');
    if (!this.fecha || this.fecha > this.hoy) return this.avisos.mostrar('error', 'La fecha del pago no puede ser posterior a hoy.');
    if (importe > this.saldo && !await this.confirmacion.preguntar({
      titulo: 'El pago supera lo que falta cobrar',
      nombre: `$ ${this.importe(importe)}`,
      detalle: `Falta cobrar $ ${this.importe(this.saldo)}. ¿Registrarlo igual?`,
      aceptar: 'Registrar igual'
    })) return;

    this.guardando.set(true);
    try {
      this.cambio.emit(await this.ordenes.registrarPago(this.orden.id, { fecha: this.fecha, importe, medio: this.medio }));
      this.abierto.set(false);
      this.avisos.mostrar('success', 'Pago registrado.');
    } catch (error) {
      this.avisos.mostrar('error', mensajeDeError(error, 'No se pudo registrar el pago.'));
    } finally {
      this.guardando.set(false);
    }
  }

  async quitar(pago: Pago): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar este pago?', `$ ${this.importe(pago.importe)} · ${pago.medio}`, 'No se puede deshacer.')) return;
    try {
      this.cambio.emit(await this.ordenes.quitarPago(this.orden.id, pago.id));
      this.avisos.mostrar('success', 'Pago eliminado.');
    } catch (error) {
      this.avisos.mostrar('error', mensajeDeError(error, 'No se pudo eliminar el pago.'));
    }
  }
}
