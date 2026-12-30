import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

import type { ControlEdicion } from '../services/novedades.service';

/** Franja de aviso arriba de un formulario que otra persona también está editando. */
@Component({
  selector: 'app-aviso-edicion',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (control.cambio()) {
      <div class="ae ae--cambio" role="alert">
        <span class="material-symbols-outlined">sync_problem</span>
        <p><strong>Otra persona guardó cambios en {{ control.nombre }}.</strong> Lo que ves acá quedó desactualizado.</p>
        <button type="button" (click)="recargar()">Ver los cambios</button>
      </div>
    } @else if (control.tambien(); as quienes) {
      <div class="ae" role="status">
        <span class="material-symbols-outlined">group</span>
        <p><strong>{{ quienes }}</strong> también tiene abierta {{ control.nombre }}. Pónganse de acuerdo antes de guardar.</p>
      </div>
    }
  `,
  styles: [`
    .ae { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; padding: 12px 16px; border-radius: 10px; background: var(--f-fef3c7, #fef3c7); color: var(--t-78350f, #78350f); font: 500 14px 'Inter', sans-serif; }
    .ae--cambio { background: var(--f-fee2e2, #fee2e2); color: var(--t-b91c1c, #b91c1c); }
    p { flex: 1 1 240px; margin: 0; }
    button { min-height: 40px; padding: 8px 14px; border: 1px solid currentColor; border-radius: 8px; background: none; color: inherit; font: 700 13px 'Inter', sans-serif; cursor: pointer; }
  `]
})
export class AvisoEdicionComponent {
  @Input({ required: true }) control!: ControlEdicion;

  /** Si hay algo escrito sin guardar, el navegador pregunta antes de recargar. */
  recargar(): void {
    window.location.reload();
  }
}
