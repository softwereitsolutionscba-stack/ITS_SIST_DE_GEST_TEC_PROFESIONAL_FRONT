/** Modelo y cálculos puros del registro interno de horas de desarrollo. */

export const ACTIVIDADES_DESARROLLO = [
  'Desarrollo',
  'Personalización',
  'Modificación',
  'Corrección de errores',
  'Mantenimiento',
  'Actualización',
  'Investigación y planificación',
] as const;

export const ACLARACION_HORAS = 'Valor estimativo del tiempo de desarrollo. Importe informativo interno, no constituye una operación comercial.';

export type ActividadDesarrollo = typeof ACTIVIDADES_DESARROLLO[number];
export type EstadoHoraDesarrollo = 'En curso' | 'Finalizado';

export interface RegistroHoraDesarrollo {
  id: string;
  proyecto: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  modulo: string;
  actividad: ActividadDesarrollo;
  descripcion: string;
  horas: number;
  minutos: number;
  observaciones: string;
  estado: EstadoHoraDesarrollo;
  cargaHistorica: boolean;
  autorUid: string;
  autorNombre: string;
  createdAt: string;
  updatedAt: string;
  cronometroInicioMs: number | null;
  cronometroAcumuladoMs: number;
  cronometroPausado: boolean;
}

export interface FiltrosHoras {
  proyecto?: string;
  desde?: string;
  hasta?: string;
  modulo?: string;
  actividad?: string;
}

export interface ConfiguracionDesarrollo {
  valorHora: number;
  moneda: string;
}

export type ModalidadLicencia = 'demo' | 'final';

export interface LicenciaDesarrollo {
  modalidad: ModalidadLicencia;
  demoDesde: string;
  demoHasta: string;
  activadaEn: string | null;
  credencialUsuario: string;
}

export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const fechaObjeto = new Date(anio, mes - 1, dia);
  return fechaObjeto.getFullYear() === anio
    && fechaObjeto.getMonth() === mes - 1
    && fechaObjeto.getDate() === dia;
}

function minutosDesdeHora(hora: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(hora)) return null;
  const [horas, minutos] = hora.split(':').map(Number);
  if (horas > 23 || minutos > 59) return null;
  return horas * 60 + minutos;
}

/** Devuelve la duración entre dos horarios; rechaza rangos inválidos o invertidos. */
export function duracionEntreHoras(inicio: string, fin: string): { horas: number; minutos: number } | null {
  const desde = minutosDesdeHora(inicio);
  const hasta = minutosDesdeHora(fin);
  if (desde == null || hasta == null || hasta <= desde) return null;
  const total = hasta - desde;
  return { horas: Math.floor(total / 60), minutos: total % 60 };
}

/** Solo suma los registros finalizados; los "En curso" no aportan minutos. */
export function minutosRegistro(registro: RegistroHoraDesarrollo): number {
  if (registro.estado !== 'Finalizado') return 0;
  const horas = Number(registro.horas) || 0;
  const minutos = Number(registro.minutos) || 0;
  return Math.max(0, Math.round(horas * 60 + minutos));
}

export function formatearDuracion(horas: number, minutos: number): string {
  return `${Math.max(0, Math.floor(horas))} h ${String(Math.max(0, Math.floor(minutos))).padStart(2, '0')} min`;
}

export function formatearCronometro(milisegundos: number): string {
  const total = Math.max(0, Math.floor(milisegundos / 1000));
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;
  return [horas, minutos, segundos].map(n => String(n).padStart(2, '0')).join(':');
}

export function valorEstimado(totalMinutos: number, valorHora: number): number {
  return Math.round((Math.max(0, totalMinutos) / 60) * (Number(valorHora) || 0));
}

function coincide(valor: string | undefined, busqueda: string | undefined): boolean {
  if (!busqueda?.trim()) return true;
  return (valor ?? '').toLocaleLowerCase('es').includes(busqueda.trim().toLocaleLowerCase('es'));
}

export function filtrarRegistros(registros: RegistroHoraDesarrollo[], filtros: FiltrosHoras): RegistroHoraDesarrollo[] {
  return registros.filter(r =>
    coincide(r.proyecto, filtros.proyecto)
    && coincide(r.modulo, filtros.modulo)
    && coincide(r.actividad, filtros.actividad)
    && (!filtros.desde || r.fecha >= filtros.desde)
    && (!filtros.hasta || r.fecha <= filtros.hasta)
  );
}

export function totalMinutos(registros: RegistroHoraDesarrollo[]): number {
  return registros.reduce((total, registro) => total + minutosRegistro(registro), 0);
}

export interface TotalPorClave {
  clave: string;
  minutos: number;
}

/** Agrupa los minutos por proyecto, módulo, actividad, mes o año. */
export function totalizarPor(registros: RegistroHoraDesarrollo[], clave: keyof RegistroHoraDesarrollo): TotalPorClave[] {
  const mapa = new Map<string, number>();
  for (const registro of registros) {
    const valor: string = String(registro[clave] ?? 'Sin dato');
    mapa.set(valor, (mapa.get(valor) ?? 0) + minutosRegistro(registro));
  }
  return Array.from(mapa, ([claveValor, minutos]) => ({ clave: claveValor, minutos }))
    .sort((a, b) => b.minutos - a.minutos);
}

export function totalizarPorPeriodo(registros: RegistroHoraDesarrollo[], tipo: 'mes' | 'anio'): TotalPorClave[] {
  const mapa = new Map<string, number>();
  for (const registro of registros) {
    const periodo = tipo === 'mes' ? registro.fecha.slice(0, 7) : registro.fecha.slice(0, 4);
    if (!periodo) continue;
    mapa.set(periodo, (mapa.get(periodo) ?? 0) + minutosRegistro(registro));
  }
  return Array.from(mapa, ([clave, minutos]) => ({ clave, minutos }))
    .sort((a, b) => a.clave.localeCompare(b.clave));
}

/** Devuelve el primer error de validación o null cuando el registro es válido. */
export function validarHoraDesarrollo(registro: RegistroHoraDesarrollo): string | null {
  if (!registro.proyecto?.trim()) return 'Ingresá el proyecto.';
  if (!esFechaValida(registro.fecha)) return 'Ingresá una fecha válida.';
  if (!registro.modulo?.trim()) return 'Ingresá el módulo.';
  if (!ACTIVIDADES_DESARROLLO.includes(registro.actividad)) return 'Elegí una actividad del catálogo.';
  if (!registro.descripcion?.trim()) return 'Describí el trabajo realizado.';
  if (minutosDesdeHora(registro.horaInicio) == null) return 'Ingresá la hora de inicio.';
  if (registro.estado === 'Finalizado') {
    if (minutosDesdeHora(registro.horaFin) == null) return 'Ingresá la hora de finalización.';
    if (!duracionEntreHoras(registro.horaInicio, registro.horaFin)) return 'El rango horario es inválido.';
  }
  if (!Number.isInteger(registro.horas) || registro.horas < 0) return 'Las horas deben ser un entero positivo.';
  if (!Number.isInteger(registro.minutos) || registro.minutos < 0 || registro.minutos > 59) {
    return 'Los minutos deben estar entre 0 y 59.';
  }
  return null;
}

function normalizar(texto: string): string {
  return texto.trim().toLocaleLowerCase('es');
}

/** Evita cargar dos veces el mismo trabajo (fecha, horario, proyecto y descripción). */
export function esDuplicado(registros: RegistroHoraDesarrollo[], candidato: RegistroHoraDesarrollo): boolean {
  return registros.some(r => r.id !== candidato.id
    && r.fecha === candidato.fecha
    && r.horaInicio === candidato.horaInicio
    && normalizar(r.proyecto) === normalizar(candidato.proyecto)
    && normalizar(r.modulo) === normalizar(candidato.modulo)
    && normalizar(r.actividad) === normalizar(candidato.actividad)
    && normalizar(r.descripcion) === normalizar(candidato.descripcion));
}
