import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/** Nombre de la empresa contratante. */
@Injectable({ providedIn: 'root' })
export class NombreEmpresaService {
  private readonly maxLongitud = 80;

  constructor(private readonly almacen: Almacen) {}

  get(): string {
    return this.normalizar(this.almacen.configuracion<string>('nombre-empresa'));
  }

  async guardar(nombre: string): Promise<string> {
    const normalizado = this.normalizar(nombre);
    if (!normalizado) throw new Error('Ingresá el nombre de la empresa.');
    await this.almacen.guardarConfiguracion('nombre-empresa', normalizado);
    return normalizado;
  }

  quitar(): Promise<void> {
    return this.almacen.quitarConfiguracion('nombre-empresa');
  }

  private normalizar(nombre: string | null): string {
    return String(nombre ?? '').trim().slice(0, this.maxLongitud);
  }
}
