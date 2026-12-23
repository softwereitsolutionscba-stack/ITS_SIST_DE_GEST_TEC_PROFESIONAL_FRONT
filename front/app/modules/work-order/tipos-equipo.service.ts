import { Injectable } from '@angular/core';
import { WorkOrderService } from './work-order.service';

/** Tipos de equipo base plus los registrados por el usuario. */
const TIPOS_BASE = ['Celular', 'PC', 'Notebook', 'Tablet', 'Impresora'];

@Injectable({ providedIn: 'root' })
export class TiposEquipoService {
  private readonly storageKey = 'tiposEquipo';

  constructor(private readonly ordenes: WorkOrderService) {}

  getAll(): string[] {
    const usados = this.ordenes.getAll()
      .map(o => o.tipoEquipo?.trim())
      .filter((t): t is string => !!t && t !== 'Otro' && !TIPOS_BASE.includes(t));

    const personalizados = Array.from(new Set([...this.leerGuardados(), ...usados]))
      .filter(t => !TIPOS_BASE.includes(t))
      .sort((a, b) => a.localeCompare(b, 'es'));

    return [...TIPOS_BASE, ...personalizados];
  }

  agregar(tipo: string): string[] {
    const valor = tipo.trim();
    if (!valor || valor === 'Otro' || TIPOS_BASE.includes(valor)) return this.getAll();

    const actuales = this.getAll();
    if (!actuales.some(t => t.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'))) {
      const personalizados = actuales
        .filter(t => !TIPOS_BASE.includes(t))
        .concat(valor)
        .sort((a, b) => a.localeCompare(b, 'es'));
      localStorage.setItem(this.storageKey, JSON.stringify(personalizados));
    }
    return this.getAll();
  }

  private leerGuardados(): string[] {
    try {
      const data = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]');
      return Array.isArray(data) ? data.filter((t): t is string => typeof t === 'string' && !!t.trim()) : [];
    } catch {
      return [];
    }
  }
}
