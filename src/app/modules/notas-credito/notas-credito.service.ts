import { Injectable } from '@angular/core';

import { Almacen } from '../../core/datos/almacen';
import { NotaCredito } from './nota-credito.model';

@Injectable({ providedIn: 'root' })
export class NotasCreditoService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): NotaCredito[] {
    return this.almacen.lista<NotaCredito>('notasCredito');
  }

  getById(id: number): NotaCredito | undefined {
    return this.getAll().find(n => n.id === id);
  }

  save(nota: Omit<NotaCredito, 'id' | 'nro'>): Promise<NotaCredito> {
    return this.almacen.crear<NotaCredito>('notasCredito', nota);
  }

  update(id: number, data: Partial<Omit<NotaCredito, 'id' | 'nro'>>): Promise<NotaCredito> {
    return this.almacen.actualizar<NotaCredito>('notasCredito', id, data);
  }

  delete(id: number): Promise<void> {
    return this.almacen.borrar('notasCredito', id);
  }

  /** Próximo número estimado; el definitivo lo asigna el servidor al guardar. */
  getNextNumber(): number {
    return this.getAll().reduce(
      (max, n) => (Number.isFinite(Number(n.nro)) && Number(n.nro) > max ? Number(n.nro) : max),
      0
    ) + 1;
  }

  /** Fecha local (YYYY-MM-DD), no UTC. */
  hoy(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
}
