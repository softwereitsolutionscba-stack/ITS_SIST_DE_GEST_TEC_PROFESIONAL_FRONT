import { Injectable } from '@angular/core';

import { Almacen } from '../../core/datos/almacen';

/** Configuración persistida de las notas de crédito. */
export interface ConfiguracionNotaCredito {
  /** Validez por defecto de la nota de crédito, en días. */
  validezDias: number;
}

/**
 * Configuración de notas de crédito.
 * La validez por defecto se aplica a las notas nuevas y puede
 * ajustarse por nota individual.
 */
@Injectable({ providedIn: 'root' })
export class ConfiguracionNotaCreditoService {

  /** Validez por defecto si no hay nada configurado. */
  readonly validezPorDefecto = 30;

  constructor(private readonly almacen: Almacen) {}

  get(): ConfiguracionNotaCredito {
    try {
      const parsed = this.almacen.configuracion<any>('nota-credito');
      return { validezDias: this.normalizarDias(parsed?.validezDias) };
    } catch {
      return { validezDias: this.validezPorDefecto };
    }
  }

  /** Validez por defecto en días. */
  getValidezDias(): number {
    return this.get().validezDias;
  }

  /** Guarda la validez por defecto (en días). */
  async guardarValidezDias(dias: number | string): Promise<ConfiguracionNotaCredito> {
    const config: ConfiguracionNotaCredito = { validezDias: this.normalizarDias(dias) };
    await this.almacen.guardarConfiguracion('nota-credito', config);
    return config;
  }

  private normalizarDias(valor: unknown): number {
    if (valor === null || valor === undefined) return this.validezPorDefecto;
    const texto = String(valor).trim();
    if (texto === '') return this.validezPorDefecto;
    const num = typeof valor === 'number' ? valor : Number(texto);
    if (!Number.isFinite(num) || num < 0) return this.validezPorDefecto;
    return Math.floor(num);
  }
}
