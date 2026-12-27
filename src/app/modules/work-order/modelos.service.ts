import { Injectable } from '@angular/core';
import { WorkOrderService } from './work-order.service';

/** Catálogo de modelos usados en las órdenes, similar al de marcas. */
@Injectable({ providedIn: 'root' })
export class ModelosService {
  constructor(private readonly ordenes: WorkOrderService) {}

  getAll(): string[] {
    const usados = this.ordenes.getAll()
      .map(o => o.modelo?.trim())
      .filter((m): m is string => !!m);

    return Array.from(new Set(usados)).sort((a, b) => a.localeCompare(b, 'es'));
  }
}
