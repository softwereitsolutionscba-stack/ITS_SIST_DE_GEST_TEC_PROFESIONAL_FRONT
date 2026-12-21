import { Injectable } from '@angular/core';

/** Configuración del remito de retiro / actualización de costo. */
export interface ConfiguracionRemito {
  /** Plazo correspondiente para retirar sin generar remito de actualización de costo (días). */
  plazoRetiroDias: number;
}

@Injectable({ providedIn: 'root' })
export class ConfiguracionRemitoService {
  private readonly storageKey = 'st_config_remito';
  readonly porDefecto = 30;

  getPlazoRetiroDias(): number {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
      const n = Number(parsed?.plazoRetiroDias);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : this.porDefecto;
    } catch {
      return this.porDefecto;
    }
  }

  guardarPlazoRetiroDias(dias: number | string): ConfiguracionRemito {
    const n = typeof dias === 'number' ? dias : Number(String(dias ?? '').trim());
    const valor = Number.isFinite(n) && n >= 0 ? Math.floor(n) : this.porDefecto;
    const config: ConfiguracionRemito = { plazoRetiroDias: valor };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(config));
    } catch { /* almacenamiento no disponible */ }
    return config;
  }
}
