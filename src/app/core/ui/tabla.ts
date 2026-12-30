import { ChangeDetectionStrategy, Component, Directive, HostBinding, HostListener, Input } from '@angular/core';

type Valor = string | number | null | undefined;

const comparador = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
export const TAMANO_PAGINA = 25;

/**
 * Orden y paginado de un listado. Recibe cómo leer el valor de cada columna
 * ordenable; `ver()` devuelve solo las filas de la página actual.
 */
export class Tabla<T> {
  pagina = 1;
  /** Filas por página; 0 las muestra todas. */
  tamano = TAMANO_PAGINA;
  total = 0;

  private filtro = '';
  private origen: T[] = [];
  private estado = '';
  private filas: T[] = [];

  /** `columna` y `descendente` son el orden inicial. */
  constructor(private readonly valores: Record<string, (fila: T) => Valor>, public columna = '', public descendente = false) {}

  get paginas(): number {
    return this.tamano ? Math.max(1, Math.ceil(this.total / this.tamano)) : 1;
  }

  get desde(): number { return this.total ? (this.pagina - 1) * this.tamano + 1 : 0; }
  get hasta(): number { return this.tamano ? Math.min(this.total, this.pagina * this.tamano) : this.total; }

  /** Tocar el mismo título otra vez invierte el orden. */
  ordenarPor(columna: string): void {
    this.descendente = this.columna === columna && !this.descendente;
    this.columna = columna;
    this.pagina = 1;
  }

  /** `filtro` identifica los filtros puestos: si cambian, vuelve a la primera página. */
  ver(lista: T[], ...filtro: unknown[]): T[] {
    const clave = JSON.stringify(filtro);
    if (clave !== this.filtro) {
      this.filtro = clave;
      this.pagina = 1;
    }
    this.total = lista.length;
    this.pagina = Math.min(this.pagina, this.paginas);

    // Angular lo pide en cada refresco: solo se vuelve a ordenar si algo cambió.
    const estado = [this.columna, this.descendente, this.pagina, this.tamano].join('|');
    const igual = estado === this.estado && lista.length === this.origen.length && lista.every((x, i) => x === this.origen[i]);
    if (!igual) {
      this.estado = estado;
      this.origen = [...lista];
      const ordenada = this.ordenada(lista);
      this.filas = this.tamano ? ordenada.slice((this.pagina - 1) * this.tamano, this.pagina * this.tamano) : ordenada;
    }
    return this.filas;
  }

  /** Todas las filas, en el orden que se ve en pantalla. */
  ordenada(lista: T[]): T[] {
    const leer = this.valores[this.columna];
    if (!leer) return [...lista];
    const vacio = (v: Valor) => v === null || v === undefined || v === '';
    return lista.map(fila => ({ fila, valor: leer(fila) })).sort((a, b) => {
      // Lo que no tiene dato queda siempre al final.
      if (vacio(a.valor) || vacio(b.valor)) return Number(vacio(a.valor)) - Number(vacio(b.valor));
      const orden = typeof a.valor === 'number' && typeof b.valor === 'number'
        ? a.valor - b.valor
        : comparador.compare(String(a.valor), String(b.valor));
      return this.descendente ? -orden : orden;
    }).map(x => x.fila);
  }
}

/** Para `*ngFor`: al actualizarse los datos se conserva la fila, con su menú abierto. */
export const porId = (_: number, fila: { id: number }) => fila.id;

/** Título de columna que ordena el listado: `<th appOrden="cliente" [tabla]="tabla">`. */
@Directive({ selector: 'th[appOrden]', standalone: true })
export class OrdenDirective {
  @Input({ required: true }) appOrden = '';
  @Input({ required: true }) tabla!: Tabla<any>;

  @HostBinding('class.th-orden') readonly clase = true;
  @HostBinding('attr.tabindex') readonly foco = 0;
  @HostBinding('attr.title') readonly ayuda = 'Tocá para ordenar';
  @HostBinding('attr.aria-sort') get orden(): string {
    if (this.tabla.columna !== this.appOrden) return 'none';
    return this.tabla.descendente ? 'descending' : 'ascending';
  }

  @HostListener('click')
  @HostListener('keydown.enter')
  ordenar(): void { this.tabla.ordenarPor(this.appOrden); }

  @HostListener('keydown.space', ['$event'])
  conEspacio(evento: Event): void {
    evento.preventDefault();
    this.ordenar();
  }
}

/** Botones de página y cantidad de filas a mostrar. */
@Component({
  selector: 'app-paginador',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    @if (tabla.total) {
      <div class="paginador">
        <span class="paginador__rango">Mostrando {{ tabla.desde }} a {{ tabla.hasta }} de {{ tabla.total }}</span>
        <label class="paginador__tamano">Ver
          <select class="select-moderno" [value]="tabla.tamano" (change)="cambiarTamano($event)">
            @for (n of [25, 50, 100, 0]; track n) {
              <option [value]="n" [selected]="n === tabla.tamano">{{ n || 'Todos' }}</option>
            }
          </select>
        </label>
        <div class="paginador__botones">
          <button type="button" (click)="ir(1)" [disabled]="tabla.pagina === 1" aria-label="Primera página">
            <span class="material-symbols-outlined">first_page</span></button>
          <button type="button" (click)="ir(tabla.pagina - 1)" [disabled]="tabla.pagina === 1" aria-label="Página anterior">
            <span class="material-symbols-outlined">chevron_left</span></button>
          <span>Página {{ tabla.pagina }} de {{ tabla.paginas }}</span>
          <button type="button" (click)="ir(tabla.pagina + 1)" [disabled]="tabla.pagina === tabla.paginas" aria-label="Página siguiente">
            <span class="material-symbols-outlined">chevron_right</span></button>
          <button type="button" (click)="ir(tabla.paginas)" [disabled]="tabla.pagina === tabla.paginas" aria-label="Última página">
            <span class="material-symbols-outlined">last_page</span></button>
        </div>
      </div>
    }
  `,
  styles: [`
    .paginador { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; padding: 12px 16px; font: 500 13px 'Inter', sans-serif; color: var(--t-475569, #475569); }
    .paginador__rango { margin-right: auto; }
    .paginador__tamano { display: flex; align-items: center; gap: 8px; margin: 0; }
    .paginador__botones { display: flex; align-items: center; gap: 4px; }
    .paginador__botones span:not(.material-symbols-outlined) { margin: 0 6px; font-weight: 600; white-space: nowrap; }
    button { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; border: 1px solid var(--b-dbe4e8, #dbe4e8);
      border-radius: 8px; background: var(--f-ffffff, #fff); color: var(--t-00685f, #00685f); cursor: pointer; }
    button:hover:not(:disabled) { background: var(--f-f0faf8, #f0faf8); }
    button:disabled { opacity: .4; cursor: default; }
    button .material-symbols-outlined { font-size: 20px; }
    @media (max-width: 768px) { .paginador { justify-content: center; } .paginador__rango { margin: 0; } }
  `]
})
export class PaginadorComponent {
  @Input({ required: true }) tabla!: Tabla<any>;

  ir(pagina: number): void { this.tabla.pagina = pagina; }

  cambiarTamano(evento: Event): void {
    this.tabla.tamano = Number((evento.target as HTMLSelectElement).value);
    this.tabla.pagina = 1;
  }
}
