import { AfterViewInit, Component, ElementRef, EventEmitter, inject, Input, Output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { LARGO_MINIMO_PASSWORD, UsuariosService } from '../../modules/usuarios/usuarios.service';
import { mensajeDeError } from '../datos/api.service';
import { AvisosService } from './avisos.service';

/** Cada persona cambia su propia contraseña. */
@Component({
  selector: 'app-cambiar-contrasena',
  standalone: true,
  imports: [FormsModule],
  template: `
    <dialog #dialogo class="cc" aria-labelledby="cc-titulo" (cancel)="$event.preventDefault(); cancelar()">
      <form (ngSubmit)="guardar()">
        <h2 id="cc-titulo"><span class="material-symbols-outlined" aria-hidden="true">lock_reset</span>
          {{ obligatorio ? 'Elegí tu contraseña' : 'Cambiar contraseña' }}</h2>
        @if (obligatorio) {
          <p>Tu contraseña actual la puso otra persona. Elegí una nueva, que solo vos conozcas, para seguir.</p>
        }
        <label>Contraseña actual
          <input [type]="tipo" name="actual" [(ngModel)]="actual" autocomplete="current-password" required /></label>
        <label>Contraseña nueva
          <input [type]="tipo" name="nueva" [(ngModel)]="nueva" autocomplete="new-password" required /></label>
        <small>Mínimo {{ largo }} caracteres.</small>
        <label>Repetí la contraseña nueva
          <input [type]="tipo" name="repetida" [(ngModel)]="repetida" autocomplete="new-password" required /></label>
        <label class="cc__ver"><input type="checkbox" name="ver" [(ngModel)]="ver" /> Mostrar lo que escribo</label>
        @if (error()) { <p class="cc__error" role="alert">{{ error() }}</p> }
        <div class="cc__botones">
          <button type="button" class="cc__btn" (click)="cancelar()">{{ obligatorio ? 'Cerrar sesión' : 'Cancelar' }}</button>
          <button type="submit" class="cc__btn cc__btn--ok" [disabled]="guardando()">Guardar</button>
        </div>
      </form>
    </dialog>
  `,
  styles: [`
    .cc { width: min(400px, calc(100vw - 32px)); margin: auto; padding: 24px; border: 0; border-radius: 16px; background: var(--f-ffffff, #fff); color: var(--t-191c1e, #191c1e);
      font: 500 14px 'Inter', sans-serif; box-shadow: 0 24px 60px #0005; }
    .cc::backdrop { background: rgba(15, 23, 42, .55); }
    form { display: flex; flex-direction: column; gap: 10px; }
    h2 { display: flex; align-items: center; gap: 8px; margin: 0 0 4px; font-size: 18px; font-weight: 700; }
    h2 .material-symbols-outlined { color: var(--t-00685f, #00685f); }
    p { margin: 0; line-height: 1.5; color: var(--t-475569, #475569); }
    label { display: flex; flex-direction: column; gap: 5px; margin: 0; font-weight: 600; color: var(--t-334155, #334155); }
    input:not([type=checkbox]) { width: 100%; min-height: 42px; padding: 9px 12px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 10px; font: 500 15px 'Inter', sans-serif; }
    input:focus { outline: 3px solid #5eead4; border-color: var(--b-00685f, #00685f); }
    small { margin-top: -5px; color: var(--t-64748b, #64748b); }
    .cc__ver { flex-direction: row; align-items: center; gap: 8px; font-weight: 500; }
    .cc p.cc__error { padding: 9px 12px; border-radius: 8px; background: var(--f-fef2f2, #fef2f2); color: var(--t-b91c1c, #b91c1c); font-weight: 600; }
    .cc__botones { display: flex; gap: 10px; margin-top: 8px; }
    .cc__btn { flex: 1; min-height: 42px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 10px; background: var(--f-ffffff, #fff); color: var(--t-334155, #334155); font: 700 14px 'Inter', sans-serif; cursor: pointer; }
    .cc__btn--ok { border-color: var(--b-00685f, #00685f); background: #00685f; color: #fff; }
    .cc__btn:disabled { opacity: .6; }
  `]
})
export class CambiarContrasenaComponent implements AfterViewInit {
  private readonly usuarios = inject(UsuariosService);
  private readonly avisos = inject(AvisosService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  /** Primer ingreso: no se puede seguir sin elegir una contraseña propia. */
  @Input() obligatorio = false;
  @Output() cerrado = new EventEmitter<void>();
  @Output() salir = new EventEmitter<void>();

  readonly largo = LARGO_MINIMO_PASSWORD;
  readonly error = signal('');
  readonly guardando = signal(false);
  actual = '';
  nueva = '';
  repetida = '';
  ver = false;

  get tipo(): string { return this.ver ? 'text' : 'password'; }

  ngAfterViewInit(): void { this.dialogo().nativeElement.showModal(); }

  cancelar(): void { (this.obligatorio ? this.salir : this.cerrado).emit(); }

  async guardar(): Promise<void> {
    if (this.guardando()) return;
    this.error.set(this.revisar());
    if (this.error()) return;
    this.guardando.set(true);
    try {
      await this.usuarios.cambiarContrasena(this.actual, this.nueva);
      this.avisos.mostrar('success', 'Contraseña cambiada.');
      this.cerrado.emit();
    } catch (error) {
      this.error.set(mensajeDeError(error, 'No se pudo cambiar la contraseña.'));
    } finally {
      this.guardando.set(false);
    }
  }

  private revisar(): string {
    if (!this.actual) return 'Escribí tu contraseña actual.';
    if (this.nueva.length < this.largo) return `La contraseña nueva tiene que tener al menos ${this.largo} caracteres.`;
    if (this.nueva !== this.repetida) return 'Las dos contraseñas nuevas no coinciden.';
    if (this.nueva === this.actual) return 'La contraseña nueva tiene que ser distinta de la actual.';
    return '';
  }
}
