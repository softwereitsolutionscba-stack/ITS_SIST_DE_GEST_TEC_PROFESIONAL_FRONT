export interface Tecnico {
  id: number;
  nombre: string;
  email: string;
  telefono: string;
  especialidades: string[];
  domicilio?: string;
  activo: boolean;
  tipo: 'interno' | 'externo';
  /** Habilita al técnico para figurar como "Recibido por" en las órdenes de trabajo. */
  puedeRecibirEquipos?: boolean;
  fechaIngreso?: string;
}
