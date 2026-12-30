import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/** Opciones de seguridad que se activan desde Configuración. */
@Injectable({ providedIn: 'root' })
export class ConfiguracionSeguridadService {
  constructor(private readonly almacen: Almacen) {}

  /** Quien entra con una contraseña que le puso otra persona tiene que elegir la suya. */
  pedirCambioInicial(): boolean {
    return this.almacen.configuracion<{ pedirCambioInicial?: boolean }>('seguridad')?.pedirCambioInicial === true;
  }

  guardar(pedirCambioInicial: boolean): Promise<void> {
    return this.almacen.guardarConfiguracion('seguridad', { pedirCambioInicial });
  }
}
