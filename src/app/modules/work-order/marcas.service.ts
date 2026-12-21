import { Injectable } from '@angular/core';
import { WorkOrderService } from './work-order.service';

/** Catálogo simple de marcas usadas en las órdenes. */
@Injectable({ providedIn: 'root' })
export class MarcasService {
  private readonly storageKey = 'marcas';

  constructor(private readonly ordenes: WorkOrderService) {}

  getAll(): string[] {
    const guardadas = this.leerGuardadas();
    const usadas = this.ordenes.getAll()
      .map(o => o.marca?.trim())
      .filter((m): m is string => !!m);

    return Array.from(new Set([...guardadas, ...usadas]))
      .sort((a, b) => a.localeCompare(b, 'es'));
  }

  agregar(marca: string): string[] {
    const valor = marca.trim();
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

  private leerGuardadas(): string[] {
    try {
      const data = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]');
      return Array.isArray(data) ? data.filter((m): m is string => typeof m === 'string' && !!m.trim()) : [];
    } catch {
      return [];
    }
  }
}
