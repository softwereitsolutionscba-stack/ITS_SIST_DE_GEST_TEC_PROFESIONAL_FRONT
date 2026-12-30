/** Modelos del módulo AVISOS – REPORTES – MESA DE AYUDA. */

export type TipoComunicacion = 'Aviso' | 'Reporte';
export type TipoNotificacionComunicacion = TipoComunicacion | 'Actualización' | 'Presupuesto';
export type PrioridadComunicacion = 'Baja' | 'Normal' | 'Alta' | 'Crítica';

export type EstadoAviso = 'Pendiente' | 'Leído' | 'Confirmado' | 'Resuelto' | 'Cerrado';
export type EstadoReporte =
  | 'Pendiente'
  | 'Recibido'
  | 'En revisión'
  | 'En desarrollo'
  | 'En pruebas'
  | 'Solucionado'
  | 'Cerrado'
  | 'Reabierto';
export type EstadoComunicacion = EstadoAviso | EstadoReporte;

export type TipoDestinatario = 'usuario' | 'tecnico' | 'area' | 'administrador';

export interface DestinatarioComunicacion {
  tipo: TipoDestinatario;
  id: string;
  nombre: string;
  areaId?: string;
}

export interface AdjuntoComunicacion {
  nombre: string;
  tipo: string;
  tamano: number;
  dataUrl?: string;
}

export interface IntervencionComunicacion {
  id: string;
  fecha: string;
  usuarioUid: string;
  usuarioNombre: string;
  accion: string;
  detalle: string;
  estadoAnterior?: string;
  estadoNuevo?: string;
  responsableAnterior?: string;
  responsableNuevo?: string;
}

export interface ComunicacionBase {
  id: string;
  numero: string;
  tipo: TipoComunicacion;
  titulo: string;
  descripcion: string;
  autorUid: string;
  autorNombre: string;
  areaOrigenId?: string;
  areaOrigenNombre?: string;
  destinatarios: DestinatarioComunicacion[];
  areaDestinoId?: string;
  areaDestinoNombre?: string;
  responsableId?: string;
  responsableNombre?: string;
  prioridad: PrioridadComunicacion;
  fechaLimite?: string;
  adjuntos: AdjuntoComunicacion[];
  estado: EstadoComunicacion;
  createdAt: string;
  updatedAt: string;
  fechaLectura?: string;
  fechaConfirmacion?: string;
  fechaFinalizacion?: string;
  solucion?: string;
  observacionesInternas: string[];
  historial: IntervencionComunicacion[];
}

export interface Aviso extends ComunicacionBase {
  tipo: 'Aviso';
  estado: EstadoAviso;
}

export interface Reporte extends ComunicacionBase {
  tipo: 'Reporte';
  estado: EstadoReporte;
  modulo: string;
  tipoInconveniente: string;
}

export type Comunicacion = Aviso | Reporte;

export interface NotificacionComunicacion {
  id: string;
  comunicacionId: string;
  tipo: TipoNotificacionComunicacion;
  titulo: string;
  detalle: string;
  autorNombre: string;
  destinatarioUid: string;
  destinatarioNombre: string;
  estado: string;
  prioridad: PrioridadComunicacion;
  leida: boolean;
  createdAt: string;
  fechaLectura?: string;
  ruta: string;
}

export interface AreaTrabajo {
  id: string;
  nombre: string;
  responsableId?: string;
  responsableNombre?: string;
  activo: boolean;
  createdAt: string;
}

export interface ResponsableArea {
  id: string;
  nombre: string;
  origen: 'usuario' | 'tecnico' | 'manual';
  referenciaId?: string;
  areaId?: string;
}

export type TipoActualizacion =
  | 'Corrección de errores'
  | 'Mejora funcional'
  | 'Actualización general'
  | 'Nueva funcionalidad'
  | 'Mantenimiento preventivo';

export interface ActualizacionSistema {
  id: string;
  numero: string;
  sistema: string;
  clienteInstalacion: string;
  modulo: string;
  descripcionProblema: string;
  solucionImplementada: string;
  fechaIntervencion: string;
  versionAnterior: string;
  versionNueva: string;
  commitGit: string;
  responsable: string;
  observacionesTecnicas: string;
  tipo: TipoActualizacion;
  estado: 'Registrada' | 'Implementada y verificada' | 'Publicada';
  notificados: string[];
  createdAt: string;
}

export interface ConfiguracionAvisosReportes {
  whatsapp: {
    habilitado: false;
    proveedor: string;
    endpoint: string;
    credencialEnServidor: boolean;
    estado: string;
  };
}

export const AREAS_BASE = [
  'Administración',
  'Servicio técnico',
  'Reparación de impresoras',
  'Reparación de computadoras',
  'Desarrollo de software',
  'Soporte técnico',
  'Compras',
  'Depósito',
  'Otras áreas',
];

export const ESTADOS_REPORTE: EstadoReporte[] = [
  'Pendiente', 'Recibido', 'En revisión', 'En desarrollo', 'En pruebas', 'Solucionado', 'Cerrado', 'Reabierto'
];

export const ESTADOS_AVISO: EstadoAviso[] = ['Pendiente', 'Leído', 'Confirmado', 'Resuelto', 'Cerrado'];

export const TIPOS_ACTUALIZACION: TipoActualizacion[] = [
  'Corrección de errores',
  'Mejora funcional',
  'Actualización general',
  'Nueva funcionalidad',
  'Mantenimiento preventivo',
];

export const CONFIG_AVISOS_REPORTES_BASE: ConfiguracionAvisosReportes = {
  whatsapp: {
    habilitado: false,
    proveedor: '',
    endpoint: '',
    credencialEnServidor: false,
    estado: 'Envío automático deshabilitado: requiere proveedor configurado de forma segura en el servidor.'
  }
};

export function esReporte(comunicacion: Comunicacion | NotificacionComunicacion | ActualizacionSistema): boolean {
  return 'tipo' in comunicacion && comunicacion.tipo === 'Reporte';
}

export function estadosPara(tipo: TipoComunicacion): EstadoComunicacion[] {
  return tipo === 'Reporte' ? [...ESTADOS_REPORTE] : [...ESTADOS_AVISO];
}

export function nivelPrioridad(prioridad: PrioridadComunicacion): 'info' | 'aviso' | 'critico' {
  if (prioridad === 'Crítica') return 'critico';
  if (prioridad === 'Alta') return 'aviso';
  return 'info';
}

export function prefijoNumero(tipo: TipoComunicacion): string {
  return tipo === 'Reporte' ? 'REP' : 'AVI';
}

export function idDestinatario(tipo: TipoDestinatario, id: string | number): string {
  return `${tipo}-${id}`;
}
