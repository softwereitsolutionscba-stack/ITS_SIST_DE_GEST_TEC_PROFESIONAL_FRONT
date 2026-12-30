import { ConfirmacionService } from '../../../core/ui/confirmacion.service';
import { AvisoComponent } from '../../../core/ui/aviso.component';
import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';

import { AlmacenApi } from '../../datos/almacen-api.service';
import { ApiService, mensajeDeError } from '../../datos/api.service';
import { marcarImportado, resumenLocal, reunirDatosLocales } from '../../datos/datos-locales';
import { AuthService } from '../../services/auth.service';

/** Pasa al servidor lo que las versiones anteriores guardaban en el navegador. */
@Component({
  selector: 'app-importar-datos',
  standalone: true,
  imports: [CommonModule, AvisoComponent],
  template: `
    <section class="importar" *ngIf="esAdmin && (pendientes.length)">
      <h2><span class="material-symbols-outlined">cloud_upload</span> Datos guardados en este navegador</h2>
      <ng-container *ngIf="pendientes.length">
        <p>
          Este navegador tiene datos de la versión anterior que todavía no están en el servidor:
          <strong>{{ resumen }}</strong>. También se copian los usuarios, la configuración y los avisos.
        </p>
        <p>Se puede hacer una sola vez y con el servidor vacío. Usá el navegador que tenga los datos más completos;
          los de este equipo no se borran.</p>
        <button type="button" [disabled]="importando" (click)="importar()">
          {{ importando ? 'Importando…' : 'Importar al servidor' }}
        </button>
      </ng-container>
      <app-aviso [(texto)]="mensaje" [error]="hayError"></app-aviso>
    </section>
  `,
  styles: [`
    .importar { background: var(--f-fff7ed, #fff7ed); border: 1px solid #fdba74; border-radius: 14px; padding: 18px 20px; margin-bottom: 20px; color: var(--t-431407, #431407); }
    h2 { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-size: 1.05rem; }
    p { margin: 0 0 10px; }
    button { border: 0; border-radius: 10px; padding: 10px 18px; background: #c2410c; color: #fff; font-weight: 700; }
    button:disabled { opacity: .6; }
  `]
})
export class ImportarDatosComponent {
  private readonly confirmacion = inject(ConfirmacionService);

  readonly esAdmin: boolean;
  pendientes = resumenLocal();
  importando = false;
  mensaje = '';
  hayError = false;

  constructor(auth: AuthService, private readonly api: ApiService, private readonly almacen: AlmacenApi) {
    this.esAdmin = auth.getCurrentUserRole() === 'Administrador';
  }

  get resumen(): string {
    return this.pendientes.map(p => `${p.cantidad} ${p.nombre}`).join(', ');
  }

  async importar(): Promise<void> {
    const acepta = await this.confirmacion.preguntar({
      titulo: '¿Copiar los datos al servidor?', nombre: this.resumen, detalle: 'Solo se puede hacer una vez.', aceptar: 'Importar'
    });
    if (!acepta) return;
    this.importando = true;
    this.mensaje = '';
    try {
      await this.api.post('/importar', reunirDatosLocales());
      marcarImportado();
      this.pendientes = [];
      this.hayError = false;
      this.mensaje = 'Datos importados. Ya están disponibles para todos los usuarios.';
      await this.almacen.cargar();
    } catch (error) {
      this.hayError = true;
      this.mensaje = mensajeDeError(error, (error as Error).message);
    } finally {
      this.importando = false;
    }
  }
}
