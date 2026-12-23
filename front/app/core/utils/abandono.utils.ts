import { WorkOrder } from '../../modules/work-order/work-order.service';

export type NivelAlertaAbandono = 30 | 60 | 90;

/**
 * Días transcurridos desde que el equipo quedó "Lista para entregar" y
 * todavía no fue retirado. Devuelve null si la orden ya no está en ese
 * estado (se entregó, se canceló, etc.) o si no hay registro de cuándo
 * pasó a "Lista para entregar" en el historial.
 */
export function diasEsperandoRetiro(orden: WorkOrder): number | null {
  if (orden.estado !== 'Lista para entregar') return null;
  const entrada = [...(orden.historial ?? [])]
    .reverse()
    .find(h => h.a === 'Lista para entregar');
  if (!entrada) return null;

  const desde = new Date(entrada.fecha).getTime();
  if (Number.isNaN(desde)) return null;

  const dias = Math.floor((Date.now() - desde) / (1000 * 60 * 60 * 24));
  return dias >= 0 ? dias : null;
}

/** Devuelve el umbral de alerta alcanzado (30/60/90) o null si no llegó a ninguno. */
export function nivelAlertaAbandono(dias: number | null): NivelAlertaAbandono | null {
  if (dias == null) return null;
  if (dias >= 90) return 90;
  if (dias >= 60) return 60;
  if (dias >= 30) return 30;
  return null;
}

export const MOTIVO_ABANDONO_AUTOMATICO =
  'Equipo no retirado dentro de los 90 días desde que quedó listo para entregar (Art. 1947 CCyC).';
