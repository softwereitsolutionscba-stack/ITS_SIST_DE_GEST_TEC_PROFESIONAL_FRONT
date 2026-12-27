import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/** Configuración del remito de retiro / actualización de costo. */
export interface ConfiguracionRemito {
  /** Plazo correspondiente para retirar sin generar remito de actualización de costo (días). */
  plazoRetiroDias: number;
}

@Injectable({ providedIn: 'root' })
export class ConfiguracionRemitoService {
  readonly porDefecto = 30;

  constructor(private readonly almacen: Almacen) {}

  getPlazoRetiroDias(): number {
    try {
      const parsed = this.almacen.configuracion<any>('remito');
      const n = Number(parsed?.plazoRetiroDias);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : this.porDefecto;
    } catch {
      return this.porDefecto;
    }
  }

  async guardarPlazoRetiroDias(dias: number | string): Promise<ConfiguracionRemito> {
    const n = typeof dias === 'number' ? dias : Number(String(dias ?? '').trim());
    const valor = Number.isFinite(n) && n >= 0 ? Math.floor(n) : this.porDefecto;
    const config: ConfiguracionRemito = { plazoRetiroDias: valor };
    await this.almacen.guardarConfiguracion('remito', config);
    return config;
  }
}
