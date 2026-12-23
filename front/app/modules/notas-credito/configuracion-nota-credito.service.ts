import { Injectable } from '@angular/core';

/** Configuración persistida de las notas de crédito. */
export interface ConfiguracionNotaCredito {
  /** Validez por defecto de la nota de crédito, en días. */
  validezDias: number;
}

/**
 * Configuración de notas de crédito, persistida en este navegador.
 * La validez por defecto se aplica a las notas nuevas y puede
 * ajustarse por nota individual.
 */
@Injectable({ providedIn: 'root' })
export class ConfiguracionNotaCreditoService {
  private readonly storageKey = 'st_config_nota_credito';

  /** Validez por defecto si no hay nada configurado. */
  readonly validezPorDefecto = 30;

  get(): ConfiguracionNotaCredito {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : null;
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
  guardarValidezDias(dias: number | string): ConfiguracionNotaCredito {
    const config: ConfiguracionNotaCredito = { validezDias: this.normalizarDias(dias) };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(config));
    } catch {
      /* almacenamiento no disponible */
    }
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
