import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/**
 * Etiqueta del usuario en la barra superior (ej. "ADMINISTRADOR").
 * Si no se configura, se usa el rol del usuario que está usando el sistema.
 */
@Injectable({ providedIn: 'root' })
export class EtiquetaUsuarioService {
  constructor(private readonly almacen: Almacen) {}

  get(): string {
    return String(this.almacen.configuracion<string>('etiqueta-usuario') ?? '').trim();
  }

  guardar(valor: string): Promise<void> {
    return this.almacen.guardarConfiguracion('etiqueta-usuario', String(valor ?? '').trim());
  }

  quitar(): Promise<void> {
    return this.almacen.quitarConfiguracion('etiqueta-usuario');
  }
}
