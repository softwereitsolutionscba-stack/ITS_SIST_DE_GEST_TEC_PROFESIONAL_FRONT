import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { ApiService, mensajeDeError } from '../../../../core/datos/api.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';
import { formatearImporte } from '../../../../core/utils/importes.utils';
import { linkWhatsApp, TELEFONO_SOPORTE_DESARROLLADOR } from '../../../../core/utils/whatsapp.utils';
import type { EstadoPresupuesto, PoliticaPresupuesto, PresupuestoItem, TipoPresupuesto } from '../../../presupuestos/presupuesto.model';

/** Lo que el servidor muestra al cliente. */
export interface PresupuestoCliente {
  nro: number;
  fecha: string;
  nombre: string;
  tipo: TipoPresupuesto;
  detalleGeneral?: string;
  detalleOtro?: string;
  items?: PresupuestoItem[];
  sinCosto: boolean;
  costo?: number;
  dias: number;
  venceEl?: string;
  fechaEntrega: string;
  politica: PoliticaPresupuesto;
  estado: EstadoPresupuesto;
  puedeResponder: boolean;
  vencido: boolean;
}

/** Página pública: el cliente ve su presupuesto y lo acepta o lo rechaza. */
@Component({
  selector: 'app-presupuesto-cliente',
  standalone: true,
  imports: [FechaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pc">
      <header>
        <h1>IT Solutions - Softwere</h1>
        <p>Tu presupuesto</p>
      </header>

      @if (error()) {
        <section class="pc-tarjeta pc-centro" role="alert">
          <p>{{ error() }}</p>
          <button type="button" class="pc-boton" (click)="cargar()">Reintentar</button>
        </section>
      } @else if (presupuesto(); as p) {
        @switch (p.estado) {
          @case ('Aceptado') {
            <section class="pc-estado pc-estado--si" role="status"><span class="material-symbols-outlined">check_circle</span>
              <div><strong>Aceptaste este presupuesto</strong><p>El taller ya recibió tu respuesta.</p></div></section>
          }
          @case ('Rechazado') {
            <section class="pc-estado pc-estado--no" role="status"><span class="material-symbols-outlined">cancel</span>
              <div><strong>Rechazaste este presupuesto</strong><p>El taller ya recibió tu respuesta.</p></div></section>
          }
          @default {
            @if (p.vencido) {
              <section class="pc-estado pc-estado--no" role="status"><span class="material-symbols-outlined">event_busy</span>
                <div><strong>Este presupuesto está vencido</strong><p>Escribinos para actualizar el precio.</p></div></section>
            }
          }
        }

        <section class="pc-tarjeta">
          <h2>Hola, {{ p.nombre }}</h2>
          <dl>
            <div><dt>Presupuesto</dt><dd>#{{ p.nro }}</dd></div>
            <div><dt>Fecha</dt><dd>{{ p.fecha | fecha }}</dd></div>
            @if (p.venceEl) { <div><dt>Válido hasta</dt><dd>{{ p.venceEl | fecha }}</dd></div> }
            @if (p.fechaEntrega) { <div><dt>Entrega estimada</dt><dd>{{ p.fechaEntrega | fecha }}</dd></div> }
          </dl>
        </section>

        <section class="pc-tarjeta">
          <h2>{{ p.tipo === 'Venta de equipo nuevo' ? 'Equipo nuevo' : p.tipo === 'Otro' ? 'Detalle' : 'Trabajo a realizar' }}</h2>
          @if (p.detalleGeneral) { <p class="pc-texto">{{ p.detalleGeneral }}</p> }
          @if (p.detalleOtro) { <p class="pc-texto">{{ p.detalleOtro }}</p> }
          @for (item of p.items ?? []; track $index) {
            <div class="pc-item">
              <div><strong>{{ item.nombre }}</strong>
                @if (item.descripcion) { <small>{{ item.descripcion }}</small> }
                @for (c of item.componentes ?? []; track $index) {
                  <small>{{ c.nombre }}@if (c.detalle) { · {{ c.detalle }} }@if (c.precio) { · $ {{ importe(c.precio) }} }</small>
                }</div>
              <span>$ {{ importe(item.precio) }}</span>
            </div>
          }
          <div class="pc-total"><span>Precio</span><strong>{{ p.sinCosto ? 'Sin costo' : '$ ' + importe(p.costo) }}</strong></div>
        </section>

        @if (p.puedeResponder) {
          <section class="pc-responder">
            @if (errorRespuesta()) { <p role="alert">{{ errorRespuesta() }}</p> }
            <button type="button" class="pc-boton" [disabled]="enviando()" (click)="responder(true)">
              <span class="material-symbols-outlined">check</span> Aceptar presupuesto</button>
            <button type="button" class="pc-boton pc-boton--no" [disabled]="enviando()" (click)="responder(false)">Rechazar</button>
          </section>
        }

        <a class="pc-whatsapp" [href]="whatsapp()" target="_blank" rel="noopener">Consultar por WhatsApp</a>
      }
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f8fafc; font-family: 'Inter', sans-serif; color: #1e293b; }
    .pc { display: flex; flex-direction: column; gap: 16px; max-width: 520px; margin: 0 auto; padding: 28px 16px 40px; }
    header { text-align: center; }
    h1 { margin: 0; color: #00685f; font-size: 24px; font-weight: 800; }
    header p { margin: 4px 0 0; color: #475569; font-size: 15px; }
    .pc-tarjeta { padding: 18px 20px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; }
    .pc-centro { text-align: center; }
    h2 { margin: 0 0 12px; font-size: 18px; font-weight: 700; }
    dl { margin: 0; }
    dl div { display: flex; justify-content: space-between; gap: 16px; padding: 6px 0; }
    dt { color: #475569; font-size: 14px; font-weight: 500; }
    dd { margin: 0; font-size: 15px; font-weight: 600; text-align: right; }
    .pc-texto { margin: 0 0 12px; font-size: 15px; white-space: pre-line; overflow-wrap: anywhere; }
    .pc-item { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-top: 1px solid #f1f5f9; font-size: 15px; }
    .pc-item div { min-width: 0; overflow-wrap: anywhere; }
    .pc-item small { display: block; color: #475569; font-size: 13px; }
    .pc-item > span { white-space: nowrap; }
    .pc-total { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding-top: 14px; border-top: 2px solid #e2e8f0; font-size: 16px; }
    .pc-total strong { color: #00685f; font-size: 26px; }
    .pc-estado { display: flex; align-items: center; gap: 14px; padding: 16px 20px; border-radius: 12px; }
    .pc-estado .material-symbols-outlined { font-size: 34px; }
    .pc-estado strong { font-size: 17px; }
    .pc-estado p { margin: 2px 0 0; font-size: 14px; }
    .pc-estado--si { background: #dcfce7; color: #166534; }
    .pc-estado--no { background: #fee2e2; color: #991b1b; }
    .pc-responder { display: flex; flex-direction: column; gap: 10px; }
    .pc-responder p { margin: 0; color: #b91c1c; font-size: 14px; text-align: center; }
    .pc-boton { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 52px; border: 1px solid #00685f; border-radius: 12px; background: #00685f; color: #fff; font: 700 16px 'Inter', sans-serif; cursor: pointer; }
    .pc-boton--no { border-color: #cbd5e1; background: #fff; color: #991b1b; }
    .pc-boton:disabled { opacity: .6; cursor: default; }
    .pc-whatsapp { min-height: 44px; padding: 12px; color: #00685f; font-size: 15px; font-weight: 600; text-align: center; text-decoration: underline; }
  `]
})
export class PresupuestoClienteComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly ruta = `/presupuesto-cliente/${encodeURIComponent(inject(ActivatedRoute).snapshot.paramMap.get('enlace') ?? '')}`;

  readonly presupuesto = signal<PresupuestoCliente | null>(null);
  readonly error = signal('');
  readonly errorRespuesta = signal('');
  readonly enviando = signal(false);
  readonly whatsapp = computed(() =>
    linkWhatsApp(TELEFONO_SOPORTE_DESARROLLADOR, `Hola, quiero consultar por el presupuesto #${this.presupuesto()?.nro}.`));

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.error.set('');
    try {
      this.presupuesto.set(await this.api.get<PresupuestoCliente>(this.ruta));
    } catch (error) {
      this.error.set(mensajeDeError(error, 'No se pudo abrir el presupuesto.'));
    }
  }

  async responder(acepta: boolean): Promise<void> {
    const p = this.presupuesto();
    if (!p || this.enviando()) return;
    const confirma = await this.confirmacion.preguntar({
      titulo: acepta ? '¿Aceptar el presupuesto?' : '¿Rechazar el presupuesto?',
      nombre: p.sinCosto ? `Presupuesto #${p.nro}` : `Presupuesto #${p.nro} · $ ${this.importe(p.costo)}`,
      detalle: 'Le avisamos al taller. Después no vas a poder cambiar la respuesta desde acá.',
      aceptar: acepta ? 'Sí, aceptar' : 'Sí, rechazar', cancelar: 'Volver', peligro: !acepta,
    });
    if (!confirma) return;
    this.enviando.set(true);
    this.errorRespuesta.set('');
    try {
      this.presupuesto.set(await this.api.post<PresupuestoCliente>(`${this.ruta}/responder`, { acepta }));
      window.scrollTo({ top: 0 });
    } catch (error) {
      this.errorRespuesta.set(mensajeDeError(error, 'No se pudo enviar la respuesta.'));
    } finally {
      this.enviando.set(false);
    }
  }

  importe(valor: number | undefined): string {
    return formatearImporte(valor);
  }
}
