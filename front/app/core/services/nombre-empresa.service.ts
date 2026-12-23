import { Injectable } from '@angular/core';

/** Nombre de la empresa contratante, persistido en este navegador. */
@Injectable({ providedIn: 'root' })
export class NombreEmpresaService {
  private readonly storageKey = 'st_nombre_empresa';
  private readonly maxLongitud = 80;

  get(): string {
    try {
      return String(localStorage.getItem(this.storageKey) ?? '').trim().slice(0, this.maxLongitud);
    } catch {
      return '';
    }
  }

  guardar(nombre: string): string {
    const normalizado = String(nombre ?? '').trim().slice(0, this.maxLongitud);
    if (!normalizado) throw new Error('Ingresá el nombre de la empresa.');

    try {
      localStorage.setItem(this.storageKey, normalizado);
    } catch {
      throw new Error('No se pudo guardar el nombre de la empresa.');
    }
    return normalizado;
  }

  quitar(): void {
    localStorage.removeItem(this.storageKey);
  }
}
