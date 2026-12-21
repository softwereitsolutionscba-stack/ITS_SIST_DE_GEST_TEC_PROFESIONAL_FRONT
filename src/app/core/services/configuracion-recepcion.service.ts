import { Injectable } from '@angular/core';

export interface ConfiguracionRecepcion {
  /** Permite que los técnicos activos figuren como "Recibido por" en las órdenes de trabajo. */
  permitirTecnicosRecibir: boolean;
}

/** Configuración general de la recepción de equipos. */
@Injectable({ providedIn: 'root' })
export class ConfiguracionRecepcionService {
  private readonly storageKey = 'st_config_recepcion';

  private readonly valoresPorDefecto: ConfiguracionRecepcion = {
    permitirTecnicosRecibir: true
  };

  get(): ConfiguracionRecepcion {
    try {
      const data = JSON.parse(localStorage.getItem(this.storageKey) ?? 'null');
      if (!data || typeof data !== 'object') return { ...this.valoresPorDefecto };
      return {
        permitirTecnicosRecibir: data.permitirTecnicosRecibir === true
      };
    } catch {
      return { ...this.valoresPorDefecto };
    }
  }

  guardar(permitirTecnicosRecibir: boolean): ConfiguracionRecepcion {
    const config: ConfiguracionRecepcion = {
      permitirTecnicosRecibir: permitirTecnicosRecibir === true
    };
    localStorage.setItem(this.storageKey, JSON.stringify(config));
    return config;
  }
}
