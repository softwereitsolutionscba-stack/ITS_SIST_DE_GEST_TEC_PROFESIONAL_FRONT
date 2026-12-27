import { Injectable } from '@angular/core';
import { Almacen } from '../../core/datos/almacen';
import { normalizarImporte } from '../../core/utils/importes.utils';
import { RecargoUrgenciaTipo } from '../../core/utils/recargo-urgencia.utils';

export interface ConfiguracionPresupuesto {
  dias: number[];
  diasPorDefecto: number;
  costoPresupuesto: number | null;
  /** Mínimo por defecto para reparaciones por Carga directa. */
  costoMinimoReparacion: number;
  /** Mínimos por tipo de equipo para Carga directa. */
  costoMinimoPorEquipo: Record<string, number>;
  /** Mínimo por defecto para reparaciones por Presupuesto. */
  costoMinimoPresupuesto: number;
  /** Mínimos por tipo de equipo para Presupuesto. */
  costoMinimoPorEquipoPresupuesto: Record<string, number>;
  /** Valor del presupuesto por tipo de equipo (distinto del costo mínimo de reparación). */
  valorPresupuestoPorEquipo: Record<string, number>;
  /** Costo de presupuesto general por defecto (solo modifica desde configuración). */
  costoPresupuestoGeneral: number | null;
  /** Recargo por reparación urgente. */
  recargoUrgenciaTipo: RecargoUrgenciaTipo;
  recargoUrgenciaValor: number;
  sinCostoPresupuesto: boolean;
  opcionCobrarCargaDirecta: boolean;
}

/** Días, valor y modalidad de los presupuestos emitidos. */
@Injectable({ providedIn: 'root' })
export class ConfiguracionPresupuestoService {
  constructor(private readonly almacen: Almacen) {}

  private readonly valoresPorDefecto: ConfiguracionPresupuesto = {
    dias: [7, 15, 30, 45, 60],
    diasPorDefecto: 30,
    costoPresupuesto: 0,
    costoMinimoReparacion: 0,
    costoMinimoPorEquipo: {},
    costoMinimoPresupuesto: 0,
    costoMinimoPorEquipoPresupuesto: {},
    valorPresupuestoPorEquipo: {},
    costoPresupuestoGeneral: 0,
    recargoUrgenciaTipo: 'porcentaje',
    recargoUrgenciaValor: 0,
    sinCostoPresupuesto: true,
    opcionCobrarCargaDirecta: false,
  };

  get(): ConfiguracionPresupuesto {
    try {
      const data = this.almacen.configuracion<any>('presupuesto');
      if (!data || !Array.isArray(data.dias)) return this.copiaPorDefecto();

      const dias = this.sanitizar(data.dias);
      if (!dias.length) return this.copiaPorDefecto();
      const porDefecto = Number(data.diasPorDefecto);
      const costo = this.sanitizarCosto(data.costoPresupuesto);
      // Modalidad por defecto: sin costo si está marcado o si no hay valor configurado.
      const sinCosto = data.sinCostoPresupuesto === true || costo === null || costo <= 0;

      return {
        dias,
        diasPorDefecto: dias.includes(porDefecto) ? porDefecto : dias[0],
        // El valor configurado se conserva siempre, aunque la modalidad por defecto sea "sin costo".
        // Es solo el valor inicial; se puede editar libremente en cada orden/presupuesto.
        costoPresupuesto: costo ?? 0,
        costoMinimoReparacion: this.sanitizarMinimo(data.costoMinimoReparacion),
        costoMinimoPorEquipo: this.sanitizarMinimos(data.costoMinimoPorEquipo),
        costoMinimoPresupuesto: this.sanitizarMinimo(data.costoMinimoPresupuesto),
        costoMinimoPorEquipoPresupuesto: this.sanitizarMinimos(data.costoMinimoPorEquipoPresupuesto),
        valorPresupuestoPorEquipo: this.sanitizarMinimos(data.valorPresupuestoPorEquipo),
        // Costo de presupuesto general: solo se modifica desde configuración.
        costoPresupuestoGeneral: this.sanitizarCosto(data.costoPresupuestoGeneral),
        recargoUrgenciaTipo: data.recargoUrgenciaTipo === 'importeFijo' ? 'importeFijo' : 'porcentaje',
        recargoUrgenciaValor: this.sanitizarRecargo(data.recargoUrgenciaValor),
        sinCostoPresupuesto: sinCosto,
        opcionCobrarCargaDirecta: data.opcionCobrarCargaDirecta === true,
      };
    } catch {
      return this.copiaPorDefecto();
    }
  }

  async guardar(
    dias: number[],
    diasPorDefecto: number,
    costoPresupuesto: number | null,
    sinCostoPresupuesto: boolean,
    opcionCobrarCargaDirecta: boolean = false,
    costoMinimoReparacion: number = 0,
    costoMinimoPorEquipo: Record<string, number> = {},
    costoMinimoPresupuesto: number = 0,
    costoMinimoPorEquipoPresupuesto: Record<string, number> = {},
    valorPresupuestoPorEquipo: Record<string, number> = {},
    recargoUrgenciaTipo: RecargoUrgenciaTipo = 'porcentaje',
    recargoUrgenciaValor: number = 0,
    costoPresupuestoGeneral: number | null = 0
  ): Promise<ConfiguracionPresupuesto> {
    const lista = this.sanitizar(dias);
    const costo = this.sanitizarCosto(costoPresupuesto);
    const sinCosto = sinCostoPresupuesto === true || costo === null || costo <= 0;
    const config: ConfiguracionPresupuesto = {
      dias: lista.length ? lista : [...this.valoresPorDefecto.dias],
      diasPorDefecto: lista.includes(diasPorDefecto)
        ? diasPorDefecto
        : (lista[0] ?? this.valoresPorDefecto.diasPorDefecto),
      // Se guarda el valor configurado aunque la modalidad por defecto sea "sin costo".
      costoPresupuesto: costo ?? 0,
      costoMinimoReparacion: this.sanitizarMinimo(costoMinimoReparacion),
      costoMinimoPorEquipo: this.sanitizarMinimos(costoMinimoPorEquipo),
      costoMinimoPresupuesto: this.sanitizarMinimo(costoMinimoPresupuesto),
      costoMinimoPorEquipoPresupuesto: this.sanitizarMinimos(costoMinimoPorEquipoPresupuesto),
      valorPresupuestoPorEquipo: this.sanitizarMinimos(valorPresupuestoPorEquipo),
      // Costo de presupuesto general: solo se guarda desde configuración.
      costoPresupuestoGeneral: this.sanitizarCosto(costoPresupuestoGeneral),
      recargoUrgenciaTipo: recargoUrgenciaTipo === 'importeFijo' ? 'importeFijo' : 'porcentaje',
      recargoUrgenciaValor: this.sanitizarRecargo(recargoUrgenciaValor),
      sinCostoPresupuesto: sinCosto,
      opcionCobrarCargaDirecta: opcionCobrarCargaDirecta === true,
    };
    await this.almacen.guardarConfiguracion('presupuesto', config);
    return config;
  }

  /**
   * Guarda el costo mínimo de un tipo de equipo sin tocar el resto de la configuración.
   * Así el valor cargado desde una orden queda disponible para editarlo en Configuración.
   */
  guardarMinimoPorEquipo(equipo: string, valor: number, presupuesto: boolean): Promise<ConfiguracionPresupuesto> {
    const config = this.get();
    const minimos = presupuesto
      ? { ...config.costoMinimoPorEquipoPresupuesto }
      : { ...config.costoMinimoPorEquipo };
    const numero = this.sanitizarMinimo(valor);
    if (numero > 0) minimos[equipo] = numero;
    else delete minimos[equipo];

    return this.guardar(
      config.dias,
      config.diasPorDefecto,
      config.costoPresupuesto,
      config.sinCostoPresupuesto,
      config.opcionCobrarCargaDirecta,
      config.costoMinimoReparacion,
      presupuesto ? config.costoMinimoPorEquipo : minimos,
      config.costoMinimoPresupuesto,
      presupuesto ? minimos : config.costoMinimoPorEquipoPresupuesto,
      config.valorPresupuestoPorEquipo,
      config.recargoUrgenciaTipo,
      config.recargoUrgenciaValor
    );
  }

  /**
   * Guarda el VALOR del presupuesto de un tipo de equipo sin tocar el resto de la configuración.
   * Es distinto del costo mínimo de reparación y se puede editar en Configuración.
   */
  guardarValorPresupuestoPorEquipo(equipo: string, valor: number): Promise<ConfiguracionPresupuesto> {
    const config = this.get();
    const valores = { ...config.valorPresupuestoPorEquipo };
    const numero = this.sanitizarCosto(valor);
    if (numero !== null && numero > 0) valores[equipo] = numero;
    else delete valores[equipo];

    return this.guardar(
      config.dias,
      config.diasPorDefecto,
      config.costoPresupuesto,
      config.sinCostoPresupuesto,
      config.opcionCobrarCargaDirecta,
      config.costoMinimoReparacion,
      config.costoMinimoPorEquipo,
      config.costoMinimoPresupuesto,
      config.costoMinimoPorEquipoPresupuesto,
      valores,
      config.recargoUrgenciaTipo,
      config.recargoUrgenciaValor
    );
  }

  private copiaPorDefecto(): ConfiguracionPresupuesto {
    return {
      ...this.valoresPorDefecto,
      dias: [...this.valoresPorDefecto.dias],
      costoMinimoPorEquipo: { ...this.valoresPorDefecto.costoMinimoPorEquipo },
      costoMinimoPorEquipoPresupuesto: { ...this.valoresPorDefecto.costoMinimoPorEquipoPresupuesto },
      valorPresupuestoPorEquipo: { ...this.valoresPorDefecto.valorPresupuestoPorEquipo },
    };
  }

  private sanitizar(valores: unknown): number[] {
    if (!Array.isArray(valores)) return [];
    return Array.from(new Set(
      valores
        .map(v => Number(v))
        .filter(v => Number.isInteger(v) && v > 0)
    )).sort((a, b) => a - b);
  }

  private sanitizarMinimos(valor: unknown): Record<string, number> {
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return {};
    const resultado: Record<string, number> = {};
    Object.entries(valor as Record<string, unknown>).forEach(([equipo, minimo]) => {
      const nombre = String(equipo ?? '').trim();
      if (!nombre) return;
      const numero = this.sanitizarMinimo(minimo);
      if (numero > 0) resultado[nombre] = numero;
    });
    return resultado;
  }

  private sanitizarMinimo(valor: unknown): number {
    const numero = this.sanitizarCosto(valor);
    return numero !== null && numero > 0 ? Math.round(numero) : 0;
  }

  private sanitizarRecargo(valor: unknown): number {
    const numero = this.sanitizarCosto(valor);
    // Redondear a entero para que el porcentaje siempre sea un número exacto
    return numero !== null && numero > 0 ? Math.round(numero) : 0;
  }

  private sanitizarCosto(valor: unknown): number | null {
    const numero = typeof valor === 'number'
      ? valor
      : normalizarImporte(String(valor ?? '').trim());
    return numero !== null && Number.isFinite(numero) && numero >= 0
      ? Math.round(numero * 100) / 100
      : null;
  }
}
