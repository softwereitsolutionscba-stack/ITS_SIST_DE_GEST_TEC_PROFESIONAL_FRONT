import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Listado sin filas: invita a cargar la primera o avisa que los filtros no encontraron nada. */
@Component({
  selector: 'app-vacio',
  standalone: true,
  template: `
    <div class="vacio">
      <div class="vacio__dibujo" aria-hidden="true">
        <svg viewBox="0 0 160 110" width="160" height="110" fill="none">
          <ellipse cx="80" cy="99" rx="56" ry="7" fill="#e2efed" />
          <rect x="30" y="26" width="74" height="60" rx="8" fill="#fff" stroke="#b9dbd6" stroke-width="2" />
          <path d="M42 44h34M42 56h50M42 68h26" stroke="#d5e8e5" stroke-width="5" stroke-linecap="round" />
          <circle cx="110" cy="62" r="27" fill="#00685f" />
          <path d="M128 18v10M123 23h10M20 46v8M16 50h8" stroke="#6bd8cb" stroke-width="2.5" stroke-linecap="round" />
        </svg>
        <span class="material-symbols-outlined">{{ filtrado ? 'search_off' : icono }}</span>
      </div>
      @if (filtrado) {
        <p class="vacio__titulo">No hay resultados</p>
        <p>Probá con otra búsqueda o quitá algún filtro.</p>
      } @else {
        <p class="vacio__titulo">{{ mensaje }}</p>
        @if (boton) {
          <button type="button" class="btn-solid btn-solid--green" (click)="crear.emit()">
            <span class="material-symbols-outlined">add</span> {{ boton }}
          </button>
        }
      }
    </div>
  `,
  styles: [`
    .vacio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 36px 16px; text-align: center;
      font: 500 14px 'Inter', sans-serif; color: var(--t-64748b, #64748b); }
    .vacio p { margin: 0; }
    .vacio .vacio__titulo { font-size: 16px; font-weight: 700; color: var(--t-334155, #334155); }
    .vacio button { margin-top: 10px; }
    .vacio__dibujo { position: relative; width: 160px; height: 110px; margin-bottom: 6px; }
    .vacio__dibujo .material-symbols-outlined { position: absolute; left: 110px; top: 62px; transform: translate(-50%, -50%); font-size: 28px; color: #fff; }
  `]
})
export class VacioComponent {
  @Input() icono = 'inbox';
  /** Ej.: «Todavía no cargaste clientes». */
  @Input() mensaje = 'Todavía no hay datos';
  /** Sin texto no se muestra el botón (por ejemplo, si el usuario no puede cargar). */
  @Input() boton = '';
  /** Hay datos, pero los filtros no dejan ver ninguno. */
  @Input() filtrado = false;
  @Output() crear = new EventEmitter<void>();
}
