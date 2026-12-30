export interface Cliente {
  id: number;
  nombre: string;
  /** Nombres de pila tal como se cargaron (puede tener uno o dos nombres). */
  nombres?: string;
  /** Apellido cargado por separado para no perder los dos nombres. */
  apellido?: string;
  dni?: string;
  email: string;
  telefono: string;
  domicilio?: string;
  activo: boolean;
  fechaCreacion?: string;
  tipo: 'cliente' | 'empresa';
  /** Historial de equipos trabajados */
  historialEquipos?: HistorialEquipo[];
  /** Razón social (principalmente para empresas) */
  razonSocial?: string;
  /** Persona de contacto (principalmente para empresas) */
  contacto?: string;
  /** CUIT de la empresa */
  cuit?: string;
}

export interface HistorialEquipo {
  id: number;
  fechaIngreso: string;
  fechaRetiro?: string;
  tipoEquipo: string;
  marca?: string;
  modelo?: string;
  nroOrden?: number;
  estado: 'Ingresada' | 'Presupuestada' | 'Aceptada' | 'En Reparación Interna' | 'En Reparación Externa' | 'Lista para entregar' | 'Entregada' | 'Sin Reparación' | 'Cancelada' | 'Abandonado';
  finalizado: boolean;
}
