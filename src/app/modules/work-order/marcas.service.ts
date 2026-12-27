import { Injectable } from '@angular/core';
import { WorkOrderService } from './work-order.service';

/** Catálogo simple de marcas usadas en las órdenes. */
@Injectable({ providedIn: 'root' })
export class MarcasService {
  constructor(private readonly ordenes: WorkOrderService) {}

  getAll(): string[] {
    const usados = this.ordenes.getAll()
      .map(o => o.marca?.trim())
      .filter((m): m is string => !!m);

    return Array.from(new Set(usados)).sort((a, b) => a.localeCompare(b, 'es'));
  }
}
