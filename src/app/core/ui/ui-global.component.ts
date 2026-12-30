import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, viewChild } from '@angular/core';

import { AvisosService } from './avisos.service';
import { CargaService } from './carga.service';
import { ConfirmacionService } from './confirmacion.service';

/** Avisos, confirmaciones e indicador de carga, comunes a todas las pantallas. */
@Component({
  selector: 'app-ui-global',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (carga.cargando() || carga.guardando()) {
      <div class="ug-barra"></div>
    }
    @if (carga.cargando()) {
      <div class="ug-cargando" role="status"><i></i> Cargando...</div>
    }

    <div class="ug-avisos" aria-live="polite">
      @for (aviso of avisos.avisos(); track aviso.id) {
        <div class="ug-aviso" [class.ug-aviso--error]="aviso.tipo === 'error'" [attr.role]="aviso.tipo === 'error' ? 'alert' : 'status'">
          <span class="material-symbols-outlined" aria-hidden="true">{{ aviso.tipo === 'error' ? 'error' : 'check_circle' }}</span>
          <span class="ug-aviso__texto">{{ aviso.texto }}</span>
          <button type="button" (click)="avisos.cerrar(aviso.id)" aria-label="Cerrar aviso">
            <span class="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>
      }
    </div>

    @if (confirmacion.pendiente(); as p) {
      <dialog #dialogo class="ug-dialogo" data-confirmacion role="alertdialog" aria-labelledby="ug-titulo"
        (cancel)="$event.preventDefault(); confirmacion.resolver(false)">
        <span class="material-symbols-outlined ug-dialogo__icono" [class.ug-dialogo__icono--peligro]="p.peligro" aria-hidden="true">
          {{ p.peligro ? 'warning' : 'help' }}
        </span>
        <h2 id="ug-titulo">{{ p.titulo }}</h2>
        @if (p.nombre) { <p class="ug-dialogo__nombre">{{ p.nombre }}</p> }
        @if (p.detalle) { <p>{{ p.detalle }}</p> }
        <div class="ug-dialogo__botones">
          <button type="button" class="ug-btn" (click)="confirmacion.resolver(false)">{{ p.cancelar ?? 'Cancelar' }}</button>
          <button type="button" class="ug-btn" [class.ug-btn--peligro]="p.peligro" [class.ug-btn--ok]="!p.peligro"
            (click)="confirmacion.resolver(true)">{{ p.aceptar ?? 'Aceptar' }}</button>
        </div>
      </dialog>
    }
  `,
  styles: [`
    :host { font-family: 'Inter', sans-serif; }
    .ug-barra { position: fixed; inset: 0 0 auto; height: 3px; z-index: 100001; overflow: hidden; animation: ug-aparecer .2s .2s both; }
    .ug-barra::after { content: ''; position: absolute; inset: 0; width: 40%; background: #00a896; animation: ug-barra 1s linear infinite; }
    .ug-cargando { position: fixed; top: 76px; left: 50%; transform: translateX(-50%); z-index: 100000; display: flex; align-items: center;
      gap: 10px; padding: 10px 18px; border-radius: 999px; background: var(--f-ffffff, #fff); color: var(--t-00685f, #00685f); font-weight: 600; font-size: 14px;
      box-shadow: 0 8px 24px #0003; animation: ug-aparecer .2s .2s both; }
    .ug-cargando i { width: 16px; height: 16px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%;
      animation: ug-girar .7s linear infinite; }

    .ug-avisos { position: fixed; top: 76px; right: 20px; z-index: 100000; display: flex; flex-direction: column; gap: 10px;
      width: min(380px, calc(100vw - 32px)); pointer-events: none; }
    .ug-aviso { display: flex; align-items: flex-start; gap: 10px; padding: 12px 12px 12px 14px; border-radius: 12px; background: #166534;
      color: #fff; font-weight: 600; font-size: 14px; line-height: 1.4; box-shadow: 0 10px 28px #0004; pointer-events: auto;
      animation: ug-entrar .2s ease-out; }
    .ug-aviso--error { background: #b91c1c; }
    .ug-aviso__texto { flex: 1; overflow-wrap: anywhere; }
    .ug-aviso .material-symbols-outlined { font-size: 20px; }
    .ug-aviso button { display: flex; padding: 0; border: 0; background: none; color: inherit; opacity: .8; cursor: pointer; }
    .ug-aviso button:hover { opacity: 1; }

    .ug-dialogo { width: min(420px, calc(100vw - 32px)); margin: auto; padding: 24px; border: 0; border-radius: 16px; background: var(--f-ffffff, #fff); text-align: center;
      color: var(--t-191c1e, #191c1e); box-shadow: 0 24px 60px #0005; }
    .ug-dialogo::backdrop { background: rgba(15, 23, 42, .5); }
    .ug-dialogo__icono { font-size: 40px; color: var(--t-00685f, #00685f); }
    .ug-dialogo__icono--peligro { color: var(--t-dc2626, #dc2626); }
    .ug-dialogo h2 { margin: 8px 0; font-size: 18px; font-weight: 700; }
    .ug-dialogo p { margin: 0 0 8px; font-size: 14px; color: var(--t-475569, #475569); overflow-wrap: anywhere; }
    .ug-dialogo p.ug-dialogo__nombre { font-size: 16px; font-weight: 700; color: var(--t-191c1e, #191c1e); }
    .ug-dialogo__botones { display: flex; gap: 10px; margin-top: 18px; }
    .ug-btn { flex: 1; min-height: 42px; padding: 10px 14px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 10px; background: var(--f-ffffff, #fff); color: var(--t-334155, #334155);
      font: 700 14px 'Inter', sans-serif; cursor: pointer; }
    .ug-btn:focus-visible { outline: 3px solid #5eead4; outline-offset: 2px; }
    .ug-btn--ok { border-color: var(--b-00685f, #00685f); background: #00685f; color: #fff; }
    .ug-btn--peligro { border-color: var(--b-dc2626, #dc2626); background: #dc2626; color: #fff; }

    @keyframes ug-girar { to { transform: rotate(360deg); } }
    @keyframes ug-aparecer { from { opacity: 0; } }
    @keyframes ug-entrar { from { opacity: 0; transform: translateX(24px); } }
    @keyframes ug-barra { from { left: -40%; } to { left: 100%; } }
    @media (max-width: 768px) { .ug-avisos { right: 16px; } }
    @media print { :host { display: none; } }
  `]
})
export class UiGlobalComponent {
  readonly avisos = inject(AvisosService);
  readonly carga = inject(CargaService);
  readonly confirmacion = inject(ConfirmacionService);
  private readonly dialogo = viewChild<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const dialogo = this.dialogo()?.nativeElement;
      // Como modal nativo, atrapa el foco y se cierra con Escape.
      if (dialogo && !dialogo.open) dialogo.showModal();
    });
  }
}
