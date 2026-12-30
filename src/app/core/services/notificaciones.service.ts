import { Injectable } from '@angular/core';
import { PresupuestosService } from '../../modules/presupuestos/presupuestos.service';
import { WorkOrder, WorkOrderService } from '../../modules/work-order/work-order.service';
import {
  diasEsperandoRetiro,
  nivelAlertaAbandono,
  NivelAlertaAbandono,
  MOTIVO_ABANDONO_AUTOMATICO
} from '../utils/abandono.utils';
import { AvisosReportesService } from '../../modules/avisos-reportes/avisos-reportes.service';
import { nivelPrioridad } from '../../modules/avisos-reportes/avisos-reportes.model';
import { AuthService } from './auth.service';
import {
  CanalNotificacion,
  ConfiguracionNotificacionesService
} from './configuracion-notificaciones.service';

export interface AlertaAbandono {
  orden: WorkOrder;
  dias: number;
  nivel: NivelAlertaAbandono;
}

export interface NotificacionTaller {
  id: string;
  titulo: string;
  detalle: string;
  canal: CanalNotificacion;
  nivel: 'info' | 'aviso' | 'critico';
  ruta: string;
  ordenId?: number;
  accionAbandonar?: boolean;
  comunicacionId?: string;
  tipoComunicacion?: string;
  destinatario?: string;
  leida?: boolean;
}

const ESTADOS_CERRADOS = ['Entregada', 'Sin Reparación', 'Cancelada', 'Abandonado'];

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  constructor(
    private workOrderService: WorkOrderService,
    private presupuestosService: PresupuestosService,
    private configService: ConfiguracionNotificacionesService,
    private authService: AuthService,
    private avisosReportesService: AvisosReportesService
  ) {}

  /** Alertas de equipos sin retirar, respetando la configuración del taller. */
  getAlertas(): AlertaAbandono[] {
    const regla = this.configService.get().recordatorioRetiro;
    if (!regla.habilitada) return [];
    const minimo = regla.parametro ?? 30;

    return this.workOrderService.getAll()
      .map(orden => {
        const dias = diasEsperandoRetiro(orden);
        const nivel = nivelAlertaAbandono(dias) ?? (dias != null && dias >= minimo ? 30 : null);
        return dias != null && dias >= minimo && nivel ? { orden, dias, nivel } : null;
      })
      .filter((a): a is AlertaAbandono => a !== null)
      .sort((a, b) => b.dias - a.dias);
  }

  /** Todas las notificaciones configuradas para el panel del taller. */
  getNotificaciones(): NotificacionTaller[] {
    const config = this.configService.get();
    const ordenes = this.workOrderService.getAll();
    const activas = ordenes.filter(o => !ESTADOS_CERRADOS.includes(o.estado));
    const notificaciones: NotificacionTaller[] = [];
    const retirados = new Set<number>();

    if (config.recordatorioRetiro.habilitada) {
      this.getAlertas().forEach(alerta => {
        retirados.add(alerta.orden.id);
        notificaciones.push({
          id: `retiro-${alerta.orden.id}`,
          titulo: 'Equipo sin retirar',
          detalle: this.interpolar(config.recordatorioRetiro.mensaje, {
            cliente: this.nombreCliente(alerta.orden),
            equipo: this.equipoTexto(alerta.orden),
            dias: alerta.dias,
            nro: alerta.orden.nro
          }),
          canal: config.recordatorioRetiro.canal,
          nivel: alerta.nivel === 90 ? 'critico' : 'aviso',
          ruta: `/ordenes/${alerta.orden.id}/editar`,
          ordenId: alerta.orden.id,
          accionAbandonar: true
        });
      });
    }

    if (config.equipoListo.habilitada) {
      ordenes
        .filter(o => o.estado === 'Lista para entregar' && !retirados.has(o.id))
        .forEach(orden => notificaciones.push({
          id: `listo-${orden.id}`,
          titulo: 'Equipo listo para entregar',
          detalle: this.interpolar(config.equipoListo.mensaje, {
            cliente: this.nombreCliente(orden),
            equipo: this.equipoTexto(orden),
            nro: orden.nro
          }),
          canal: config.equipoListo.canal,
          nivel: 'info',
          ruta: `/ordenes/${orden.id}/editar`,
          ordenId: orden.id
        }));
    }

    if (config.envioPresupuesto.habilitada) {
      activas
        .filter(o => o.estado === 'Presupuestada')
        .forEach(orden => notificaciones.push({
          id: `presupuesto-orden-${orden.id}`,
          titulo: 'Enviar presupuesto',
          detalle: this.interpolar(config.envioPresupuesto.mensaje, {
            cliente: this.nombreCliente(orden),
            equipo: this.equipoTexto(orden),
            nro: orden.nro
          }),
          canal: config.envioPresupuesto.canal,
          nivel: 'info',
          ruta: `/presupuestos/nuevo?orden=${orden.id}`,
          ordenId: orden.id
        }));

      this.presupuestosService.getAll()
        .filter(p => p.estado === 'Pendiente')
        .forEach(p => notificaciones.push({
          id: `presupuesto-${p.id}`,
          titulo: 'Presupuesto pendiente de respuesta',
          detalle: this.interpolar(config.envioPresupuesto.mensaje, {
            cliente: p.nombre,
            equipo: p.especificaciones?.equipo || p.detalle,
            nro: p.nro
          }),
          canal: config.envioPresupuesto.canal,
          nivel: 'info',
          ruta: `/presupuestos/${p.id}/editar`
        }));
    }

    // Presupuestos aceptados que ya pasaron a orden directa.
    this.presupuestosService.getAll()
      .filter(p => p.estado === 'Aceptado' && !!p.ordenReparacionId)
      .forEach(p => notificaciones.push({
        id: `orden-directa-${p.id}`,
        titulo: 'Presupuesto convertido en orden directa',
        detalle: `El presupuesto #${p.nro} pasó a la orden de trabajo #${p.ordenReparacionNro ?? p.ordenReparacionId} con los campos obligatorios completos.`,
        canal: 'Interno',
        nivel: 'info',
        ruta: `/ordenes/${p.ordenReparacionId}/editar`,
        ordenId: p.ordenReparacionId
      }));

    if (config.presupuestoVencido.habilitada) {
      const tope = config.presupuestoVencido.parametro ?? 30;
      this.presupuestosService.getAll()
        .filter(p => p.estado === 'Pendiente')
        .forEach(p => {
          const dias = this.diasDesde(p.fecha);
          if (dias == null || dias <= tope) return;
          notificaciones.push({
            id: `presupuesto-vencido-${p.id}`,
            titulo: 'Presupuesto vencido',
            detalle: this.interpolar(config.presupuestoVencido.mensaje, {
              cliente: p.nombre,
              equipo: p.especificaciones?.equipo || p.detalle,
              dias,
              nro: p.nro
            }),
            canal: config.presupuestoVencido.canal,
            nivel: 'aviso',
            ruta: `/presupuestos/${p.id}/editar`
          });
        });
    }

    if (config.ordenUrgente.habilitada) {
      activas
        .filter(o => o.prioridad === 'Urgente')
        .forEach(orden => notificaciones.push({
          id: `urgente-${orden.id}`,
          titulo: 'Orden urgente',
          detalle: this.interpolar(config.ordenUrgente.mensaje, {
            cliente: this.nombreCliente(orden),
            equipo: this.equipoTexto(orden),
            nro: orden.nro
          }),
          canal: config.ordenUrgente.canal,
          nivel: 'aviso',
          ruta: `/ordenes/${orden.id}/editar`,
          ordenId: orden.id
        }));
    }

    // Avisos, reportes y actualizaciones pendientes: se leen desde la
    // persistencia del módulo, por lo que sobreviven al cierre de sesión.
    this.avisosReportesService.getNotificacionesPendientes().forEach(n => {
      const titulo = n.tipo === 'Aviso'
        ? 'AVISO RECIBIDO'
        : n.tipo === 'Reporte'
          ? 'REPORTE ASIGNADO'
          : n.tipo === 'Presupuesto'
            ? n.titulo
            : 'ACTUALIZACIÓN DISPONIBLE';
      notificaciones.push({
        id: n.id,
        titulo,
        detalle: `${n.detalle}${n.destinatarioNombre && n.tipo !== 'Presupuesto' ? ` Para: ${n.destinatarioNombre}.` : ''}`,
        canal: 'Interno',
        nivel: nivelPrioridad(n.prioridad),
        ruta: n.ruta,
        comunicacionId: n.comunicacionId,
        tipoComunicacion: n.tipo,
        destinatario: n.destinatarioNombre,
        leida: n.leida
      });
    });

    return notificaciones.sort((a, b) => {
      const peso = { critico: 0, aviso: 1, info: 2 };
      return peso[a.nivel] - peso[b.nivel];
    });
  }

  /** Marca la notificación persistente como leída sin borrarla del historial. */
  async marcarLeidaSiCorresponde(notificacion: NotificacionTaller): Promise<void> {
    if (notificacion.comunicacionId) {
      await this.avisosReportesService.marcarNotificacionLeida(notificacion.id);
    }
  }

  async marcarAbandonado(ordenId: number): Promise<void> {
    const orden = this.workOrderService.getById(ordenId);
    if (!orden) return;

    const historial = [...(orden.historial ?? []), {
      fecha: new Date().toISOString(),
      usuario: this.authService.getCurrentUser(),
      de: orden.estado,
      a: 'Abandonado',
    }];

    await this.workOrderService.update(ordenId, {
      estado: 'Abandonado',
      motivoCierre: orden.motivoCierre || MOTIVO_ABANDONO_AUTOMATICO,
      historial,
    });
  }

  private nombreCliente(orden: WorkOrder): string {
    return [orden.nombre, orden.apellido].filter(Boolean).join(' ').trim();
  }

  private equipoTexto(orden: WorkOrder): string {
    return [orden.tipoEquipo, orden.marca, orden.modelo].filter(Boolean).join(' ').trim();
  }

  private interpolar(mensaje: string, datos: Record<string, string | number>): string {
    return mensaje.replace(/\{(\w+)\}/g, (_, clave: string) => String(datos[clave] ?? ''));
  }

  private diasDesde(fecha: string | undefined): number | null {
    if (!fecha) return null;
    const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(fecha.trim());
    const fechaCalc = partes
      ? new Date(Number(partes[3]), Number(partes[2]) - 1, Number(partes[1]))
      : new Date(fecha);
    if (Number.isNaN(fechaCalc.getTime())) return null;
    return Math.max(0, Math.floor((Date.now() - fechaCalc.getTime()) / 86400000));
  }
}
