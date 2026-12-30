import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

/** Puerta única del módulo unificado: Presupuestos + Notas de crédito + Remito compra-venta. */
@Component({
  selector: 'app-gestion-comercial',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="gc">
      <div class="gc__header">
        <div>
          <h1><span class="material-symbols-outlined">storefront</span> Gestión Comercial</h1>
          <p>Presupuestos, notas de crédito y remitos de compra-venta de equipos en un solo lugar.</p>
        </div>
        <button type="button" class="btn-solid btn-solid--orange" routerLink="/dashboard">
          <span class="material-symbols-outlined">arrow_back</span>
          Volver al inicio
        </button>
      </div>

      <div class="gc__grid">
        <a class="gc__card" routerLink="/presupuestos">
          <span class="material-symbols-outlined">request_quote</span>
          <strong>Presupuestos</strong>
          <small>Reparaciones, venta de equipos nuevos y presupuestos generales.</small>
        </a>
        <a class="gc__card" routerLink="/notas-credito">
          <span class="material-symbols-outlined">receipt_long</span>
          <strong>Notas de crédito</strong>
          <small>Notas generales, con validez configurable y firma digital.</small>
        </a>
        <a class="gc__card gc__card--primary" routerLink="/gestion-comercial/remito-compraventa">
          <span class="material-symbols-outlined">swap_horiz</span>
          <strong>Remito de compra-venta</strong>
          <small>Compraventa de equipos con datos del comprador y de IT Solutions.</small>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .gc { padding: 24px; max-width: 1100px; margin: 0 auto; font-family: 'Inter', sans-serif; }
    .gc__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
    .gc__header > .btn-solid { margin-left: auto; }
    .gc__header h1 { margin: 0 0 4px; font: 800 26px 'Inter', sans-serif; color: var(--t-00685f, #00685f); }
    .gc__header p { margin: 0 0 20px; font: 500 13px 'Inter', sans-serif; color: var(--t-6d7a77, #6d7a77); }
    .gc__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .gc__card {
      display: flex; flex-direction: column; gap: 8px; padding: 22px;
      border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 14px; background: var(--f-ffffff, #fff);
      box-shadow: 0 4px 16px rgba(15,23,42,.04); text-decoration: none;
      transition: transform .15s, box-shadow .15s;
      .material-symbols-outlined { font-size: 32px; color: var(--t-00685f, #00685f); }
      strong { font: 700 16px 'Inter', sans-serif; color: var(--t-191c1e, #191c1e); }
      small { font: 500 12px/1.5 'Inter', sans-serif; color: var(--t-6d7a77, #6d7a77); }
      &:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(0,104,95,.14); }
      &--primary { border-color: var(--b-00685f, #00685f); background: var(--f-f1faf8, #f1faf8); }
    }
  `]
})
export class GestionComercialComponent {}
