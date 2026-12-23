import { Injectable } from '@angular/core';

/** Etiquetas de campos adicionales reutilizables en futuros presupuestos. */
@Injectable({ providedIn: 'root' })
export class CamposPresupuestoService {
  private readonly storageKey = 'st_config_campos_presupuesto';

  getAll(): string[] {
    try {
      const data = JSON.parse(localStorage.getItem(this.storageKey) ?? '[]');
      return Array.isArray(data)
        ? data.filter((valor): valor is string => typeof valor === 'string' && !!valor.trim())
            .sort((a, b) => a.localeCompare(b, 'es'))
        : [];
    } catch {
      return [];
    }
  }

  agregar(etiqueta: string): string[] {
    const valor = etiqueta.trim();
    if (!valor) return this.getAll();

    const actuales = this.getAll();
    if (!actuales.some(item => item.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'))) {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify([...actuales, valor].sort((a, b) => a.localeCompare(b, 'es')))
      );
    }
    return this.getAll();
  }
}
