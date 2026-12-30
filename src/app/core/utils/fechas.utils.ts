/** Utilidades de fecha para comprobantes que aceptan ISO (YYYY-MM-DD) y es-AR (DD/MM/YYYY). */

function aFecha(valor?: string | null): Date | undefined {
  const texto = String(valor ?? '').trim();
  if (!texto) return undefined;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(texto);
  if (iso) {
    const fecha = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    if (fecha.getFullYear() === Number(iso[1]) &&
        fecha.getMonth() === Number(iso[2]) - 1 &&
        fecha.getDate() === Number(iso[3])) {
      return fecha;
    }
  }

  const esAr = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(texto);
  if (esAr) {
    const fecha = new Date(Number(esAr[3]), Number(esAr[2]) - 1, Number(esAr[1]));
    if (fecha.getFullYear() === Number(esAr[3]) &&
        fecha.getMonth() === Number(esAr[2]) - 1 &&
        fecha.getDate() === Number(esAr[1])) {
      return fecha;
    }
  }

  return undefined;
}

const ZONA_ARGENTINA = 'America/Argentina/Buenos_Aires';

/** Fecha de hoy en Argentina (AAAA-MM-DD), sin importar la hora ni la zona del equipo. */
export function hoyISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_ARGENTINA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Día en Argentina (AAAA-MM-DD) de un momento guardado con hora. */
export function diaArgentina(momento?: string | null): string {
  const fecha = new Date(momento ?? '');
  if (Number.isNaN(fecha.getTime())) return fechaISO(momento);
  return /^\d{4}-\d{2}-\d{2}$/.test(momento!)
    ? momento!
    : new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_ARGENTINA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
}

/** Fecha de hoy en Argentina tal como se guarda en órdenes y presupuestos (d/m/aaaa). */
export function hoyTexto(): string {
  return new Date().toLocaleDateString('es-AR', { timeZone: ZONA_ARGENTINA });
}

/** Pasa una fecha guardada (AAAA-MM-DD o d/m/aaaa) a AAAA-MM-DD, para comparar y ordenar. */
export function fechaISO(valor?: string | null): string {
  const fecha = aFecha(valor);
  if (!fecha) return '';
  return [fecha.getFullYear(), String(fecha.getMonth() + 1).padStart(2, '0'), String(fecha.getDate()).padStart(2, '0')].join('-');
}

export function formatearFechaDocumento(valor?: string | null): string {
  const fecha = aFecha(valor);
  if (!fecha) return '—';
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${fecha.getFullYear()}`;
}

/** Días corridos entre dos fechas; 0 cuando falta alguna o el fin es anterior. */
export function diasEntre(fechaInicio?: string | null, fechaFin?: string | null): number {
  const inicio = aFecha(fechaInicio);
  const fin = aFecha(fechaFin);
  if (!inicio || !fin) return 0;
  const inicioUTC = Date.UTC(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  const finUTC = Date.UTC(fin.getFullYear(), fin.getMonth(), fin.getDate());
  return Math.max(0, Math.round((finUTC - inicioUTC) / 86400000));
}
