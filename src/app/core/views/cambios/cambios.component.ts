import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApiService, mensajeDeError } from '../../datos/api.service';
import { OrdenDirective, PaginadorComponent, Tabla } from '../../ui/tabla';
import { VacioComponent } from '../../ui/vacio.component';

export interface CambioRegistrado {
  id: number;
  fecha: string;
  usuario: string;
  accion: string;
  tipo: string;
  nombre: string;
  /** Un cambio por línea. */
  detalle?: string;
}

interface RespuestaCambios {
  cambios: CambioRegistrado[];
  hayMas: boolean;
  personas: string[];
}

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Quién creó, cambió o borró cada cosa. Solo para administradores. */
@Component({
  selector: 'app-cambios',
  standalone: true,
  imports: [FormsModule, VacioComponent, OrdenDirective, PaginadorComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="cam">
      <header>
        <h2><span class="material-symbols-outlined">history</span> Registro de cambios</h2>
        <p>Quién creó, cambió o borró cada cosa.</p>
      </header>

      <div class="cam-filtros">
        <label>Persona
          <select [(ngModel)]="persona" (ngModelChange)="cargar()">
            <option value="">Todas</option>
            @for (p of personas(); track p) { <option [value]="p">{{ p }}</option> }
          </select></label>
        <label>Desde <input type="date" [(ngModel)]="desde" (ngModelChange)="cargar()" [max]="hasta" /></label>
        <label>Hasta <input type="date" [(ngModel)]="hasta" (ngModelChange)="cargar()" [min]="desde" /></label>
        <label class="cam-buscar">Buscar <input type="search" [(ngModel)]="busqueda" placeholder="Ej: orden #5, Juan Pérez, borró" /></label>
        @if (persona || desde || hasta || busqueda) { <button type="button" (click)="limpiar()">Limpiar</button> }
      </div>

      @if (error()) {
        <p class="cam-error" role="alert">{{ error() }} <button type="button" (click)="cargar()">Reintentar</button></p>
      } @else if (cambios(); as todos) {
        @if (hayMas()) { <p class="cam-aviso">Se muestran los 1.000 cambios más recientes. Para ver los anteriores, elegí las fechas.</p> }
        @if (filtrar(todos); as lista) {
          @if (lista.length) {
            <div class="cam-tabla">
              <table>
                <thead><tr>
                  <th appOrden="fecha" [tabla]="tabla">Cuándo</th>
                  <th appOrden="usuario" [tabla]="tabla">Quién</th>
                  <th appOrden="accion" [tabla]="tabla">Qué hizo</th>
                  <th appOrden="nombre" [tabla]="tabla">Dónde</th>
                  <th>Detalle</th>
                </tr></thead>
                <tbody>
                  @for (c of tabla.ver(lista, persona, desde, hasta, busqueda); track c.id) {
                    <tr>
                      <td data-titulo="Cuándo" class="cam-fecha">{{ fecha(c) }}</td>
                      <td data-titulo="Quién">{{ c.usuario }}</td>
                      <td data-titulo="Qué hizo"><span class="cam-accion" [class.cam-accion--borro]="c.accion === 'Borró' || c.accion === 'Eliminó'">{{ c.accion }}</span></td>
                      <td data-titulo="Dónde"><span><strong>{{ c.nombre }}</strong><small>{{ c.tipo }}</small></span></td>
                      <td data-titulo="Detalle" class="cam-detalle" [class.cam-detalle--nada]="!c.detalle">{{ c.detalle }}</td>
                    </tr>
                  }
                </tbody>
              </table>
              <app-paginador [tabla]="tabla"></app-paginador>
            </div>
          } @else {
            <app-vacio icono="history" [mensaje]="todos.length ? 'No hay cambios que coincidan' : 'No hay cambios para mostrar'"></app-vacio>
          }
        }
      }
    </div>
  `,
  styles: [`
    .cam { font-family: 'Inter', sans-serif; color: var(--t-1e293b, #1e293b); }
    header { margin-bottom: 18px; }
    h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 24px; font-weight: 700; }
    h2 .material-symbols-outlined { color: var(--t-00685f, #00685f); font-size: 28px; }
    header p { margin: 4px 0 0; color: var(--t-64748b, #64748b); font-size: 14px; }
    .cam-filtros { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-bottom: 16px; }
    .cam-filtros label { display: flex; flex-direction: column; gap: 4px; margin: 0; color: var(--t-475569, #475569); font-size: 13px; font-weight: 600; }
    .cam-filtros input, .cam-filtros select { min-height: 40px; padding: 6px 10px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 8px; background: var(--f-ffffff, #fff); color: var(--t-1e293b, #1e293b); font: 500 14px 'Inter', sans-serif; }
    .cam-buscar { flex: 1 1 240px; }
    .cam-filtros button { min-height: 40px; padding: 6px 14px; border: 1px solid var(--b-cbd5e1, #cbd5e1); border-radius: 8px; background: var(--f-ffffff, #fff); color: var(--t-334155, #334155); font: 600 13px 'Inter', sans-serif; cursor: pointer; }
    .cam-error { padding: 14px 16px; border-radius: 10px; background: var(--f-fef2f2, #fef2f2); color: var(--t-b91c1c, #b91c1c); font-size: 14px; }
    .cam-error button { margin-left: 8px; border: 0; background: none; color: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
    .cam-aviso { color: var(--t-64748b, #64748b); font-size: 13px; }
    .cam-tabla { border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 12px; background: var(--f-ffffff, #fff); overflow: hidden; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th { padding: 12px 16px; background: var(--f-f8fafc, #f8fafc); color: var(--t-475569, #475569); font-size: 13px; text-align: left; white-space: nowrap; }
    td { padding: 12px 16px; border-top: 1px solid var(--b-f1f5f9, #f1f5f9); vertical-align: top; overflow-wrap: anywhere; }
    td small { display: block; color: var(--t-64748b, #64748b); font-size: 12px; }
    .cam-fecha { white-space: nowrap; }
    .cam-accion { padding: 2px 10px; border-radius: 20px; background: var(--f-e6f4f2, #e6f4f2); color: var(--t-00685f, #00685f); font-size: 13px; font-weight: 600; white-space: nowrap; }
    .cam-accion--borro { background: var(--f-fee2e2, #fee2e2); color: var(--t-b91c1c, #b91c1c); }
    .cam-detalle { white-space: pre-line; color: var(--t-475569, #475569); font-size: 13px; }
    @media (max-width: 900px) {
      thead { display: none; }
      tr { display: block; padding: 10px 0; border-top: 1px solid var(--b-e2e8f0, #e2e8f0); }
      td { display: flex; justify-content: space-between; gap: 16px; padding: 5px 16px; border: 0; text-align: right; }
      td[data-titulo]::before { content: attr(data-titulo); flex: none; color: var(--t-64748b, #64748b); font-size: 13px; }
      .cam-detalle--nada { display: none; }
      .cam-filtros label { flex: 1 1 140px; }
      .cam-filtros .cam-buscar { flex-basis: 100%; }
    }
  `]
})
export class CambiosComponent implements OnInit {
  private readonly api = inject(ApiService);

  persona = '';
  desde = '';
  hasta = '';
  busqueda = '';
  readonly cambios = signal<CambioRegistrado[] | null>(null);
  readonly personas = signal<string[]>([]);
  readonly hayMas = signal(false);
  readonly error = signal('');
  readonly tabla = new Tabla<CambioRegistrado>({
    fecha: c => c.id, usuario: c => c.usuario, accion: c => c.accion, nombre: c => c.nombre,
  }, 'fecha', true);
  private pedido = 0;

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    const pedido = ++this.pedido;
    this.error.set('');
    const filtros = new URLSearchParams();
    if (this.persona) filtros.set('usuario', this.persona);
    if (this.desde) filtros.set('desde', this.desde);
    if (this.hasta) filtros.set('hasta', this.hasta);
    try {
      const r = await this.api.get<RespuestaCambios>(`/cambios${filtros.size ? '?' + filtros : ''}`);
      // Se cambió otro filtro mientras tanto: vale la última respuesta.
      if (pedido !== this.pedido) return;
      this.cambios.set(r.cambios);
      this.personas.set(r.personas);
      this.hayMas.set(r.hayMas);
    } catch (error) {
      if (pedido === this.pedido) this.error.set(mensajeDeError(error, 'No se pudo abrir el registro de cambios.'));
    }
  }

  limpiar(): void {
    this.persona = this.desde = this.hasta = this.busqueda = '';
    void this.cargar();
  }

  filtrar(lista: CambioRegistrado[]): CambioRegistrado[] {
    const texto = normalizar(this.busqueda.trim());
    return texto ? lista.filter(c => normalizar([c.usuario, c.accion, c.tipo, c.nombre, c.detalle].join(' ')).includes(texto)) : lista;
  }

  fecha(c: CambioRegistrado): string {
    return new Date(c.fecha).toLocaleString('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).replace(',', '');
  }
}
