export type TipoPresupuesto = 'Reparación' | 'Venta de equipo nuevo' | 'Otro';
export type PoliticaPresupuesto = 'cobrar' | 'descontar' | 'noCobrar';
export type EstadoPresupuesto = 'Pendiente' | 'Presupuesto a confirmar' | 'Aceptado' | 'Rechazado';
export type EstadoEnsamblaje = 'Pendiente' | 'En ensamblaje' | 'Ensamblado';

/** Registro del historial de generación, envíos e impresiones del presupuesto. */
export interface PresupuestoHistorialEntry {
  fecha: string;
  evento: string;
  detalle?: string;
}

/** Tipo de línea que se puede agregar al detalle del presupuesto. */
export type PresupuestoItemTipo = 'Producto / servicio' | 'Equipo' | 'Otro';

/** Componente o desglose de una línea (por ejemplo, las piezas de una PC). */
export interface PresupuestoItemComponente {
  nombre: string;
  detalle?: string;
  precio?: number;
}

/** Línea de producto, servicio o equipo agregada desde el mini-formulario. */
export interface PresupuestoItem {
  tipo?: PresupuestoItemTipo;
  nombre: string;
  descripcion?: string;
  precio: number;
  equipo?: string;
  marca?: string;
  modelo?: string;
  diagnostico?: string;
  componentes?: PresupuestoItemComponente[];
}

/** Especificaciones técnicas que se detallan en el comprobante del presupuesto. */
export interface PresupuestoEspecificaciones {
  equipo?: string;
  marca?: string;
  modelo?: string;
  serieImei?: string;
  diagnostico?: string;
  trabajo?: string;
  materiales?: string;
  materialesVisibles?: boolean;
  manoObra?: string;
  manoObraVisible?: boolean;
  /** Check que indica si la mano de obra se cobra aparte del valor del presupuesto. */
  manoObraCobrada?: boolean;
  /** Importe de mano de obra en pesos (se muestra con separador de miles). */
  manoObraCosto?: number;
  plazo?: string;
  detallesHabilitados?: boolean;
  observaciones?: string;
  /** Visibilidad por campo en el comprobante. No definido = visible. */
  camposVisibles?: Record<string, boolean>;
  equipoVisible?: boolean;
  marcaVisible?: boolean;
  modeloVisible?: boolean;
  serieImeiVisible?: boolean;
  diagnosticoVisible?: boolean;
  trabajoVisible?: boolean;
  observacionesVisible?: boolean;
  /** Campos adicionales ingresados por el usuario y reutilizables en el futuro. */
  camposPersonalizados?: PresupuestoCampoPersonalizado[];
}

/** Línea adicional libre que se imprime en el detalle del presupuesto. */
export interface PresupuestoCampoPersonalizado {
  etiqueta: string;
  valor: string;
  visible?: boolean;
}

/** Presupuesto independiente o vinculado a una orden de trabajo. */
export interface Presupuesto {
  id: number;
  nro: number;
  fecha: string;
  clienteId?: number;
  ordenId?: number;
  ordenNro?: number;
  nombre: string;
  apellido?: string;
  email?: string;
  telefono: string;
  dni?: string;
  domicilio?: string;
  tipo: TipoPresupuesto;
  consumidorFinal: boolean;
  detalle: string;
  /** Detalle general amplio, a grandes rasgos, para reparación o venta de equipo. */
  detalleGeneral?: string;
  /** Detalle libre cuando el tipo de presupuesto es "Otro". */
  detalleOtro?: string;
  /** Compatibilidad: se guarda igual a `costo` para no romper presupuestos anteriores. */
  valorPresupuestar?: number | null;
  especificaciones?: PresupuestoEspecificaciones;
  items?: PresupuestoItem[];
  presupuestoGeneral?: boolean;
  /** Compatibilidad con presupuestos guardados antes de quitar "Carga directa". */
  soloPresupuesto?: boolean;
  sinCosto: boolean;
  costo: number | null;
  dias: number;
  fechaEntrega: string;
  politica: PoliticaPresupuesto;
  /** Compatibilidad con presupuestos guardados antes de quitar "Carga directa". */
  sena?: number | null;
  estado: EstadoPresupuesto;
  /** Seguimiento del armado de equipos una vez confirmado el presupuesto. */
  estadoEnsamblaje?: EstadoEnsamblaje;
  fechaEnsamblaje?: string;
  /** Orden de reparación generada automáticamente al aceptar el presupuesto. */
  ordenReparacionId?: number;
  ordenReparacionNro?: number;
  historial?: PresupuestoHistorialEntry[];
  /** Código del enlace del cliente; lo asigna el servidor. */
  enlace?: string;
}
