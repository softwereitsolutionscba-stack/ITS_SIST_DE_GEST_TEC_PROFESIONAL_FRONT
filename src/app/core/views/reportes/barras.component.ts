import { Component, Input } from '@angular/core';

import { formatearImporte } from '../../utils/importes.utils';
import { Barra } from './reportes.utils';

/** Barras horizontales de una sola medida, con el valor al lado. Es una tabla, así también se puede leer con lector de pantalla. */
@Component({
  selector: 'app-barras',
  standalone: true,
  template: `
    <section class="bar">
      <h3>{{ titulo }}</h3>
      <p>{{ ayuda }}</p>
      @if (datos.length) {
        <table>
          <tbody>
            @for (d of datos; track d.nombre) {
              <tr [attr.data-ayuda]="detalle(d)">
                <th scope="row" [title]="d.nombre">{{ d.nombre }}</th>
                <td class="bar-pista"><span [style.width.%]="d.valor / maximo * 100"></span></td>
                <td class="bar-valor">{{ valor(d.valor) }}</td>
              </tr>
            }
          </tbody>
        </table>
      } @else { <p class="bar-nada">Sin datos en este período.</p> }
    </section>
  `,
  styles: [`
    .bar { height: 100%; padding: 18px 20px; border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 12px; background: var(--f-ffffff, #fff); font-family: 'Inter', sans-serif; }
    h3 { margin: 0; font-size: 16px; font-weight: 700; color: var(--t-1e293b, #1e293b); }
    p { margin: 2px 0 14px; font-size: 13px; color: var(--t-64748b, #64748b); }
    table { width: 100%; border-collapse: collapse; }
    tr { position: relative; }
    th { width: 34%; max-width: 0; padding: 6px 12px 6px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 500; color: var(--t-334155, #334155); }
    td { padding: 6px 0; }
    .bar-pista { border-left: 1px solid var(--b-cbd5e1, #cbd5e1); }
    .bar-pista span { display: block; height: 16px; min-width: 2px; border-radius: 0 4px 4px 0; background: #00897b; }
    tr:hover .bar-pista span { background: #00685f; }
    .bar-valor { width: 1%; padding-left: 10px; font-size: 13px; font-weight: 700; color: var(--t-1e293b, #1e293b); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    tr:hover::after { content: attr(data-ayuda); position: absolute; left: 34%; bottom: 100%; z-index: 2; padding: 6px 10px; border-radius: 8px; background: #1e293b; color: #fff; font-size: 12px; white-space: nowrap; pointer-events: none; }
    .bar-nada { margin: 24px 0; text-align: center; }
  `]
})
export class BarrasComponent {
  @Input({ required: true }) titulo = '';
  @Input() ayuda = '';
  @Input() datos: Barra[] = [];
  @Input() enPesos = false;

  get maximo(): number { return Math.max(1, ...this.datos.map(d => d.valor)); }

  valor(n: number): string { return this.enPesos ? `$ ${formatearImporte(n)}` : String(n); }

  detalle(d: Barra): string {
    const total = this.datos.reduce((s, x) => s + x.valor, 0);
    return `${d.nombre}: ${this.valor(d.valor)} (${Math.round(d.valor / (total || 1) * 100)}% del total)`;
  }
}
