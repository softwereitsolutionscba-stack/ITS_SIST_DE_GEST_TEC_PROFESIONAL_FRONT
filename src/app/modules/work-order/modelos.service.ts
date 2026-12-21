import { Injectable } from '@angular/core';
import { WorkOrderService } from './work-order.service';

/** Catálogo de modelos usados en las órdenes, similar al de marcas. */
@Injectable({ providedIn: 'root' })
export class ModelosService {
  private readonly storageKey = 'modelos';

  constructor(private readonly ordenes: WorkOrderService) {}

  getAll(): string[] {
    const guardados = this.leerGuardados();
    const usados = this.ordenes.getAll()
      .map(o => o.modelo?.trim())
      .filter((m): m is string => !!m);

    return Array.from(new Set([...guardados, ...usados]))
      .sort((a, b) => a.localeCompare(b, 'es'));
  }

  agregar(modelo: string): string[] {
    const valor = modelo.trim();
    if (!valor) return this.getAll();

    const actuales = this.getAll();
    const existe = actuales.some(m => m.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'));
    if (!existe) {
      actuales.push(valor);
      actuales.sort((a, b) => a.localeCompare(b, 'es'));
      localStorage.setItem(this.storageKey, JSON.stringify(actuales));
    }
    return actuales;
  }

  private leerGuardados(): string[] {
    try {
      const data = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]');
      return Array.isArray(data) ? data.filter((m): m is string => typeof m === 'string' && !!m.trim()) : [];
    } catch {
      return [];
    }
  }
}
