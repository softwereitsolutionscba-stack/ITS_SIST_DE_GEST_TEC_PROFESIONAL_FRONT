import { Injectable } from '@angular/core';

/** Preferencias de la barra lateral (sidebar). */
export interface ConfiguracionSidebar {
  /** Sonido suave al pasar el puntero por el menú lateral. */
  sonidoHover: boolean;
  /** Mantener visible la barra al sacar el puntero (no plegarla automáticamente). */
  barraFija: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfiguracionSidebarService {
  private readonly storageKey = 'st_config_sidebar';

  private readonly porDefecto: ConfiguracionSidebar = {
    sonidoHover: true,
    barraFija: false
  };

  get(): ConfiguracionSidebar {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        sonidoHover: typeof parsed?.sonidoHover === 'boolean' ? parsed.sonidoHover : this.porDefecto.sonidoHover,
        barraFija: typeof parsed?.barraFija === 'boolean' ? parsed.barraFija : this.porDefecto.barraFija
      };
    } catch {
      return { ...this.porDefecto };
    }
  }

  guardar(config: ConfiguracionSidebar): ConfiguracionSidebar {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(config));
    } catch { /* almacenamiento no disponible */ }
    return config;
  }
}
