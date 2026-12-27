import { Injectable } from '@angular/core';

import { Almacen } from '../../core/datos/almacen';

/** Etiquetas de campos adicionales reutilizables en futuros presupuestos. */
@Injectable({ providedIn: 'root' })
export class CamposPresupuestoService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): string[] {
    return (this.almacen.configuracion<string[]>('campos-presupuesto') ?? [])
      .sort((a, b) => a.localeCompare(b, 'es'));
  }

  async agregar(etiqueta: string): Promise<string[]> {
    const valor = etiqueta.trim();
    if (!valor) return this.getAll();

    const actuales = this.getAll();
    if (!actuales.some(item => item.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'))) {
      await this.almacen.guardarConfiguracion('campos-presupuesto', [...actuales, valor]);
    }
    return this.getAll();
  }
}
