import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/** Preferencias de la barra lateral (sidebar). */
export interface ConfiguracionSidebar {
  /** Sonido suave al pasar el puntero por el menú lateral. */
  sonidoHover: boolean;
  /** Mantener visible la barra al sacar el puntero (no plegarla automáticamente). */
  barraFija: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfiguracionSidebarService {

  private readonly porDefecto: ConfiguracionSidebar = {
    sonidoHover: true,
    barraFija: false
  };

  constructor(private readonly almacen: Almacen) {}

  get(): ConfiguracionSidebar {
    try {
      const parsed = this.almacen.configuracion<any>('sidebar');
      return {
        sonidoHover: typeof parsed?.sonidoHover === 'boolean' ? parsed.sonidoHover : this.porDefecto.sonidoHover,
        barraFija: typeof parsed?.barraFija === 'boolean' ? parsed.barraFija : this.porDefecto.barraFija
      };
    } catch {
      return { ...this.porDefecto };
    }
  }

  async guardar(config: ConfiguracionSidebar): Promise<ConfiguracionSidebar> {
    await this.almacen.guardarConfiguracion('sidebar', config);
    return config;
  }
}
