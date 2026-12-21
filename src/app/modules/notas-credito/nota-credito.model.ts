/** Nota de crédito básica emitida desde el módulo de Presupuestos. */
export interface NotaCredito {
  id: number;
  nro: number;
  /** Fecha en formato ISO (YYYY-MM-DD). */
  fecha: string;
  clienteId?: number;
  nombre: string;
  apellido?: string;
  dni?: string;
  telefono?: string;
  email?: string;
  domicilio?: string;
  /** Importe de la nota de crédito. Puede quedar vacío. */
  monto?: number | null;
  /** Detalle básico del motivo de la nota de crédito. */
  detalle: string;
  /** Nota de crédito emitida por (queda acentado quién la emitió). */
  emitidoPorNombre?: string;
  /** Validez hasta la fecha indicada en el comprobante. */
  validezHasta?: string;
}
