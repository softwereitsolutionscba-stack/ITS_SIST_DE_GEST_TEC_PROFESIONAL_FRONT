import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/** Imagen del sistema (logo institucional) mostrada junto al usuario en la barra superior. */
@Injectable({ providedIn: 'root' })
export class ImagenSistemaService {
  constructor(private readonly almacen: Almacen) {}

  get(): string | null {
    return this.almacen.configuracion<string>('imagen-sistema') || null;
  }

  guardar(dataUrl: string): Promise<void> {
    return this.almacen.guardarConfiguracion('imagen-sistema', String(dataUrl ?? ''));
  }

  quitar(): Promise<void> {
    return this.almacen.quitarConfiguracion('imagen-sistema');
  }
}
