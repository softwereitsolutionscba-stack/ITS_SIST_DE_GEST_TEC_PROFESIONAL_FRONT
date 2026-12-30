import { Component, HostListener, ViewEncapsulation } from '@angular/core';

/**
 * Envuelve los botones de ícono de una fila. En la PC se ven igual que siempre;
 * en el celular se abren desde «Acciones», con el nombre de cada uno (su `title`).
 */
@Component({
  selector: 'app-menu-acciones',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  template: `
    <button type="button" class="ma-abrir" [attr.aria-expanded]="abierto" (click)="alternar($event)">
      <span class="material-symbols-outlined" aria-hidden="true">more_vert</span> Acciones
    </button>
    @if (abierto) { <div class="ma-fondo" (click)="cerrar($event)"></div> }
    <div class="ma-lista" [class.ma-lista--abierta]="abierto" (click)="abierto = false">
      <ng-content></ng-content>
    </div>
  `,
  styles: [`
    app-menu-acciones, .ma-lista { display: contents; }
    .ma-abrir { display: none; }

    @media (max-width: 768px) {
      app-menu-acciones { display: block; }
      .ma-abrir { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 8px 14px; border: 1px solid var(--b-cbd5e1, #cbd5e1);
        border-radius: 10px; background: var(--f-ffffff, #fff); color: var(--t-334155, #334155); font: 700 13px 'Inter', sans-serif; white-space: nowrap; cursor: pointer; }
      .ma-abrir .material-symbols-outlined { font-size: 20px; }
      .ma-lista { display: none; }
      /* Hoja fija abajo: dentro de la tabla, un menú flotante quedaría cortado. */
      .ma-lista--abierta { position: fixed; inset: auto 0 0; z-index: 2001; display: flex; flex-direction: column; gap: 2px; max-height: 80vh; overflow-y: auto;
        padding: 14px 12px calc(14px + env(safe-area-inset-bottom)); border-radius: 18px 18px 0 0; background: var(--f-ffffff, #fff); box-shadow: 0 -10px 30px #0003;
        animation: ma-subir .16s ease-out; }
      .ma-lista.ma-lista--abierta > * { display: flex; align-items: center; justify-content: flex-start; gap: 14px; width: 100%; height: auto; min-height: 48px; padding: 10px 14px;
        border: 0; background: none; font: 600 15px 'Inter', sans-serif; text-align: left; text-decoration: none; }
      .ma-lista--abierta .btn-icon::after { content: attr(title); color: var(--t-1e293b, #1e293b); }
      .ma-lista--abierta .btn-icon .material-symbols-outlined { font-size: 22px; }
      .ma-lista--abierta .btn-icon .fa { width: 22px; font-size: 20px; text-align: center; }
      .ma-fondo { position: fixed; inset: 0; z-index: 2000; background: rgba(15, 23, 42, .45); }
    }
    @keyframes ma-subir { from { transform: translateY(40%); opacity: 0; } }
  `]
})
export class MenuAccionesComponent {
  abierto = false;

  alternar(evento: Event): void {
    evento.stopPropagation();
    this.abierto = !this.abierto;
  }

  cerrar(evento: Event): void {
    evento.stopPropagation();
    this.abierto = false;
  }

  @HostListener('document:keydown.escape')
  conEscape(): void { this.abierto = false; }
}
