import { Injectable } from '@angular/core';
import { Almacen } from '../../core/datos/almacen';
import { WorkOrderService } from './work-order.service';

/** Tipos de equipo base plus los registrados por el usuario. */
const TIPOS_BASE = ['Celular', 'PC', 'Notebook', 'Tablet', 'Impresora'];

@Injectable({ providedIn: 'root' })
export class TiposEquipoService {
  constructor(private readonly almacen: Almacen, private readonly ordenes: WorkOrderService) {}

  getAll(): string[] {
    const usados = this.ordenes.getAll()
      .map(o => o.tipoEquipo?.trim())
      .filter((t): t is string => !!t && t !== 'Otro' && !TIPOS_BASE.includes(t));

    const personalizados = Array.from(new Set([...this.almacen.tiposEquipo(), ...usados]))
      .filter(t => !TIPOS_BASE.includes(t))
      .sort((a, b) => a.localeCompare(b, 'es'));

    return [...TIPOS_BASE, ...personalizados];
  }

  async agregar(tipo: string): Promise<string[]> {
    const valor = tipo.trim();
    if (!valor || valor === 'Otro' || TIPOS_BASE.includes(valor)) return this.getAll();

    const actuales = this.getAll();
    if (!actuales.some(t => t.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'))) {
      await this.almacen.agregarAlCatalogo(valor);
    }
    return this.getAll();
  }
}
