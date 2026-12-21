import { Injectable } from '@angular/core';

import { NotaCredito } from './nota-credito.model';

@Injectable({ providedIn: 'root' })
export class NotasCreditoService {
  private readonly storageKey = 'st_notas_credito';

  getAll(): NotaCredito[] {
    try {
      const data = localStorage.getItem(this.storageKey);
      const lista = data ? JSON.parse(data) : [];
      if (!Array.isArray(lista)) return [];
      return lista.filter((n): n is NotaCredito => !!n && typeof n === 'object');
    } catch {
      return [];
    }
  }

  getById(id: number): NotaCredito | undefined {
    return this.getAll().find(n => n.id === id);
  }

  save(nota: Omit<NotaCredito, 'id' | 'nro'>): NotaCredito {
    const lista = this.getAll();
    const nueva: NotaCredito = {
      id: this.getNextId(lista),
      nro: this.getNextNumber(),
      ...nota
    };
    lista.push(nueva);
    this.escribir(lista);
    return nueva;
  }

  update(id: number, data: Partial<Omit<NotaCredito, 'id' | 'nro'>>): NotaCredito {
    const lista = this.getAll();
    const idx = lista.findIndex(n => n.id === id);
    if (idx === -1) throw new Error('Nota de crédito no encontrada');
    lista[idx] = { ...lista[idx], ...data };
    this.escribir(lista);
    return lista[idx];
  }

  delete(id: number): void {
    this.escribir(this.getAll().filter(n => n.id !== id));
  }

  getNextNumber(): number {
    return this.getAll().reduce(
      (max, n) => (Number.isFinite(Number(n.nro)) && Number(n.nro) > max ? Number(n.nro) : max),
      0
    ) + 1;
  }

  /** Evita IDs duplicados cuando se guardan dos notas en el mismo milisegundo. */
  private getNextId(lista: NotaCredito[]): number {
    const mayor = lista.reduce(
      (max, n) => (Number.isFinite(Number(n.id)) && Number(n.id) > max ? Number(n.id) : max),
      0
    );
    return Math.max(Date.now(), mayor + 1);
  }

  /** Fecha local (YYYY-MM-DD), no UTC. */
  hoy(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  /** Persiste sin romper si `localStorage` no está disponible o se llena. */
  private escribir(lista: NotaCredito[]): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(lista));
    } catch {
      /* almacenamiento no disponible / cuota excedida */
    }
  }
}
