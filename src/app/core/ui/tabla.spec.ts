import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OrdenDirective, PaginadorComponent, Tabla } from './tabla';

interface Fila { n: number; nombre?: string; }
const filas = (cantidad: number): Fila[] => Array.from({ length: cantidad }, (_, i) => ({ n: i + 1, nombre: `Fila ${i + 1}` }));

@Component({
  imports: [OrdenDirective, PaginadorComponent],
  template: `<table><thead><tr><th appOrden="n" [tabla]="tabla">N°</th></tr></thead>
    <tbody>@for (f of tabla.ver(lista); track f.n) { <tr><td>{{ f.n }}</td></tr> }</tbody></table><app-paginador [tabla]="tabla"></app-paginador>`
})
class PantallaComponent {
  lista = filas(60);
  tabla = new Tabla<Fila>({ n: f => f.n });
}

describe('Tabla', () => {
  const nueva = () => new Tabla<Fila>({ n: f => f.n, nombre: f => f.nombre });

  it('muestra de a 25 y deja elegir cuántas ver', () => {
    const t = nueva(), lista = filas(60);
    expect(t.ver(lista).length).toBe(25);
    expect([t.desde, t.hasta, t.paginas]).toEqual([1, 25, 3]);
    t.pagina = 3;
    expect(t.ver(lista).map(f => f.n)).toEqual([51, 52, 53, 54, 55, 56, 57, 58, 59, 60]);
    t.tamano = 0;
    expect(t.ver(lista).length).toBe(60);
  });

  it('ordena por una columna y, al repetir, invierte; lo vacío queda al final', () => {
    const t = nueva();
    const lista: Fila[] = [{ n: 1, nombre: 'Zoe' }, { n: 2 }, { n: 3, nombre: 'ángel' }, { n: 10, nombre: 'Beto' }];
    t.ordenarPor('nombre');
    expect(t.ver(lista).map(f => f.n)).toEqual([3, 10, 1, 2]);
    t.ordenarPor('nombre');
    expect(t.ver(lista).map(f => f.n)).toEqual([1, 10, 3, 2]);
    t.ordenarPor('n');
    expect(t.ver(lista).map(f => f.n)).toEqual([1, 2, 3, 10]);
  });

  it('vuelve a la primera página al cambiar un filtro y no queda en una página inexistente', () => {
    const t = nueva(), lista = filas(60);
    t.ver(lista, '');
    t.pagina = 3;
    expect(t.ver(lista, 'fila')[0].n).toBe(1);
    t.pagina = 3;
    expect(t.ver(filas(30), 'fila').length).toBe(5);
    expect(t.pagina).toBe(2);
  });

  it('refleja un cambio en una fila aunque la cantidad sea la misma', () => {
    const t = nueva(), lista = filas(2);
    t.ver(lista);
    expect(t.ver([lista[0], { n: 2, nombre: 'Otro' }])[1].nombre).toBe('Otro');
  });

  it('en pantalla responde al título y a los botones de página', () => {
    const f = TestBed.createComponent(PantallaComponent);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement, th = el.querySelector('th')!;
    const primera = () => el.querySelector('td')!.textContent;
    el.querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.click();
    f.changeDetectorRef.markForCheck(); f.detectChanges();
    expect(primera()).toBe('26');
    expect(el.textContent).toContain('Mostrando 26 a 50 de 60');
    th.click(); th.click();
    f.changeDetectorRef.markForCheck(); f.detectChanges();
    expect(primera()).toBe('60');
    expect(th.getAttribute('aria-sort')).toBe('descending');
  });
});
