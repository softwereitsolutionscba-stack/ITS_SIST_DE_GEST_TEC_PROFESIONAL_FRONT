import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

export interface ConfiguracionRecepcion {
  /** Permite que los técnicos activos figuren como "Recibido por" en las órdenes de trabajo. */
  permitirTecnicosRecibir: boolean;
}

/** Configuración general de la recepción de equipos. */
@Injectable({ providedIn: 'root' })
export class ConfiguracionRecepcionService {

  private readonly valoresPorDefecto: ConfiguracionRecepcion = {
    permitirTecnicosRecibir: true
  };

  constructor(private readonly almacen: Almacen) {}

  get(): ConfiguracionRecepcion {
    try {
      const data = this.almacen.configuracion<any>('recepcion');
      if (!data || typeof data !== 'object') return { ...this.valoresPorDefecto };
      return {
        permitirTecnicosRecibir: data.permitirTecnicosRecibir === true
      };
    } catch {
      return { ...this.valoresPorDefecto };
    }
  }

  async guardar(permitirTecnicosRecibir: boolean): Promise<ConfiguracionRecepcion> {
    const config: ConfiguracionRecepcion = {
      permitirTecnicosRecibir: permitirTecnicosRecibir === true
    };
    await this.almacen.guardarConfiguracion('recepcion', config);
    return config;
  }
}
