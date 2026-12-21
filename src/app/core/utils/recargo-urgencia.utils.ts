export type RecargoUrgenciaTipo = 'porcentaje' | 'importeFijo';

export interface ResumenRecargoUrgencia {
  urgente: boolean;
  precioBase: number;
  tipoRecargoUrgencia: RecargoUrgenciaTipo;
  valorRecargoUrgencia: number;
  recargoUrgencia: number;
  totalFinal: number;
}

export function redondearImporte(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function calcularRecargoUrgencia(
  precioBase: number | null | undefined,
  urgente: boolean,
  tipoRecargoUrgencia: RecargoUrgenciaTipo = 'porcentaje',
  valorRecargoUrgencia: number = 0
): ResumenRecargoUrgencia {
  const baseOriginal = Number(precioBase ?? 0);
  const base = Number.isFinite(baseOriginal) && baseOriginal > 0 ? baseOriginal : 0;
  const valorOriginal = Number(valorRecargoUrgencia ?? 0);
  const valor = Number.isFinite(valorOriginal) && valorOriginal > 0 ? valorOriginal : 0;
  const tipo: RecargoUrgenciaTipo = tipoRecargoUrgencia === 'importeFijo' ? 'importeFijo' : 'porcentaje';
  const recargo = urgente
    ? (tipo === 'porcentaje' ? base * valor / 100 : valor)
    : 0;

  return {
    urgente: !!urgente,
    precioBase: redondearImporte(base),
    tipoRecargoUrgencia: tipo,
    valorRecargoUrgencia: valor,
    recargoUrgencia: redondearImporte(recargo),
    totalFinal: redondearImporte(base + recargo)
  };
}
