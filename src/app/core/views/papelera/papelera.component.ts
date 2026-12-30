import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';

import { AlmacenApi } from '../../datos/almacen-api.service';
import { mensajeDeError } from '../../datos/api.service';
import { AvisosService } from '../../ui/avisos.service';
import { OrdenDirective, PaginadorComponent, Tabla } from '../../ui/tabla';
import { VacioComponent } from '../../ui/vacio.component';

export interface RegistroBorrado {
  id: number;
  /** Nombre del tipo en el servidor. */
  tipo: string;
  nombre: string;
  detalle?: string;
  borradoPor: string;
  borradoEn: string;
  seEliminaEn: string;
}

const TIPOS: Record<string, string> = {
  Cliente: 'Cliente / Empresa', Tecnico: 'Técnico', OrdenTrabajo: 'Orden', Presupuesto: 'Presupuesto',
  NotaCredito: 'Nota de crédito', RemitoCompraventa: 'Remito', Usuario: 'Usuario',
};

@Component({
  selector: 'app-papelera',
  standalone: true,
  imports: [VacioComponent, OrdenDirective, PaginadorComponent],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <div class="pap">
      <header>
        <h2><span class="material-symbols-outlined">delete</span> Papelera</h2>
        <p>Lo que se borra queda acá 30 días. Después se elimina para siempre.</p>
      </header>

      @if (error()) {
        <p class="pap-error" role="alert">{{ error() }} <button type="button" (click)="cargar()">Reintentar</button></p>
      } @else if (registros(); as lista) {
        @if (lista.length) {
          <div class="pap-tabla">
            <table>
              <thead><tr>
                <th appOrden="tipo" [tabla]="tabla">Tipo</th>
                <th appOrden="nombre" [tabla]="tabla">Qué se borró</th>
                <th appOrden="quien" [tabla]="tabla">Quién lo borró</th>
                <th appOrden="fecha" [tabla]="tabla">Cuándo</th>
                <th>Se elimina</th>
                <th><span class="visually-hidden">Acciones</span></th>
              </tr></thead>
              <tbody>
                @for (r of tabla.ver(lista); track r.id) {
                  <tr>
                    <td data-titulo="Tipo">{{ tipo(r) }}</td>
                    <td data-titulo="Qué se borró"><span><strong>{{ r.nombre }}</strong>@if (r.detalle) { <small>{{ r.detalle }}</small> }</span></td>
                    <td data-titulo="Quién lo borró">{{ r.borradoPor }}</td>
                    <td data-titulo="Cuándo">{{ fecha(r) }}</td>
                    <td data-titulo="Se elimina">{{ falta(r) }}</td>
                    <td><button type="button" class="btn-solid btn-solid--green" [disabled]="restaurando() !== null" (click)="restaurar(r)">
                      <span class="material-symbols-outlined">restore_from_trash</span> Restaurar</button></td>
                  </tr>
                }
              </tbody>
            </table>
            <app-paginador [tabla]="tabla"></app-paginador>
          </div>
        } @else {
          <app-vacio icono="delete" mensaje="La papelera está vacía"></app-vacio>
        }
      }
    </div>
  `,
  styles: [`
    .pap { font-family: 'Inter', sans-serif; color: var(--t-1e293b, #1e293b); }
    header { margin-bottom: 18px; }
    h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 24px; font-weight: 700; }
    h2 .material-symbols-outlined { color: var(--t-00685f, #00685f); font-size: 28px; }
    header p { margin: 4px 0 0; color: var(--t-64748b, #64748b); font-size: 14px; }
    .pap-error { padding: 14px 16px; border-radius: 10px; background: var(--f-fef2f2, #fef2f2); color: var(--t-b91c1c, #b91c1c); font-size: 14px; }
    .pap-error button { margin-left: 8px; border: 0; background: none; color: var(--t-b91c1c, #b91c1c); font-weight: 700; text-decoration: underline; cursor: pointer; }
    .pap-tabla { border: 1px solid var(--b-e2e8f0, #e2e8f0); border-radius: 12px; background: var(--f-ffffff, #fff); overflow: hidden; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th { padding: 12px 16px; background: var(--f-f8fafc, #f8fafc); color: var(--t-475569, #475569); font-size: 13px; text-align: left; white-space: nowrap; }
    td { padding: 12px 16px; border-top: 1px solid var(--b-f1f5f9, #f1f5f9); }
    td:last-child { text-align: right; }
    td small { display: block; color: var(--t-64748b, #64748b); font-size: 12px; }
    @media (max-width: 900px) {
      thead { display: none; }
      tr { display: block; padding: 10px 0; border-top: 1px solid var(--b-e2e8f0, #e2e8f0); }
      td { display: flex; justify-content: space-between; gap: 16px; padding: 5px 16px; border: 0; text-align: right; overflow-wrap: anywhere; }
      td[data-titulo]::before { content: attr(data-titulo); flex: none; color: var(--t-64748b, #64748b); font-size: 13px; }
      td:last-child .btn-solid { width: 100%; margin-top: 6px; min-height: 44px; }
    }
  `]
})
export class PapeleraComponent implements OnInit {
  private readonly almacen = inject(AlmacenApi);
  private readonly avisos = inject(AvisosService);

  readonly registros = signal<RegistroBorrado[] | null>(null);
  readonly error = signal('');
  readonly restaurando = signal<number | null>(null);
  readonly tabla = new Tabla<RegistroBorrado>({
    tipo: r => this.tipo(r), nombre: r => r.nombre, quien: r => r.borradoPor, fecha: r => r.borradoEn,
  }, 'fecha', true);

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    this.error.set('');
    try {
      this.registros.set(await this.almacen.papelera<RegistroBorrado>());
    } catch (error) {
      this.error.set(mensajeDeError(error, 'No se pudo abrir la papelera.'));
    }
  }

  async restaurar(registro: RegistroBorrado): Promise<void> {
    this.restaurando.set(registro.id);
    try {
      await this.almacen.restaurar(registro.id);
      this.avisos.mostrar('success', `${registro.nombre} se restauró.`);
    } catch (error) {
      this.avisos.mostrar('error', mensajeDeError(error, 'No se pudo restaurar.'));
    } finally {
      this.restaurando.set(null);
      await this.cargar();
    }
  }

  tipo(r: RegistroBorrado): string {
    return TIPOS[r.tipo] ?? r.tipo;
  }

  fecha(r: RegistroBorrado): string {
    return new Date(r.borradoEn).toLocaleString('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).replace(',', '');
  }

  falta(r: RegistroBorrado): string {
    const dias = Math.ceil((Date.parse(r.seEliminaEn) - Date.now()) / 86_400_000);
    return dias > 1 ? `En ${dias} días` : dias === 1 ? 'En 1 día' : 'Hoy';
  }
}
