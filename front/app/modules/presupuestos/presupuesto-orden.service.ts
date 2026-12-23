import { Injectable } from '@angular/core';

import { unirNombreApellido } from '../../core/utils/nombres.utils';
import { WorkOrder, WorkOrderService } from '../work-order/work-order.service';
import { Presupuesto } from './presupuesto.model';
import { PresupuestosService } from './presupuestos.service';

/**
 * Convierte un presupuesto aceptado en una orden directa (Carga directa) lista
 * para reparación, completando los campos obligatorios con los datos del
 * presupuesto y valores por defecto cuando falte alguno.
 */
@Injectable({ providedIn: 'root' })
export class PresupuestoOrdenService {
  constructor(
    private presupuestos: PresupuestosService,
    private ordenes: WorkOrderService
  ) {}

  convertir(presupuesto: Presupuesto): WorkOrder | undefined {
    if (presupuesto.estado !== 'Aceptado') return undefined;

    const existente = presupuesto.ordenReparacionId
      ? this.ordenes.getById(presupuesto.ordenReparacionId)
      : undefined;
    if (existente) return existente;

    const e = presupuesto.especificaciones ?? {};
    const primerItem = presupuesto.items?.[0];
    const tipoEquipo = e.equipo?.trim()
      || primerItem?.equipo?.trim()
      || presupuesto.detalle.trim()
      || 'Equipo a revisar';
    const marca = e.marca?.trim() || primerItem?.marca?.trim() || 'Sin marca';
    const modelo = e.modelo?.trim() || primerItem?.modelo?.trim() || '';
    const falla = e.diagnostico?.trim()
      || primerItem?.diagnostico?.trim()
      || presupuesto.detalle.trim()
      || 'Reparación presupuestada';

    const ahora = new Date().toISOString();
    const orden = this.ordenes.save({
      estado: 'En Reparación Interna',
      prioridad: 'Normal',
      fecha: this.presupuestos.hoy(),
      nombre: unirNombreApellido(presupuesto.nombre, presupuesto.apellido) || 'Cliente',
      apellido: presupuesto.apellido ?? '',
      telefono: presupuesto.telefono ?? '',
      dni: presupuesto.dni ?? '',
      domicilio: presupuesto.domicilio ?? '',
      clienteId: presupuesto.clienteId,
      tipoEquipo,
      marca,
      modelo,
      falla,
      observaciones: e.observaciones?.trim() || presupuesto.detalle.trim(),
      tipoBloqueo: 'Sin bloqueo',
      tieneContrasena: false,
      pin: '',
      garantia: '30 días',
      recibioPor: '',
      accesoriosHabilitados: (e.materialesVisibles ?? true) && !!e.materiales?.trim(),
      accesorios: (e.materialesVisibles ?? true) ? (e.materiales?.trim() || '') : '',
      soloPresupuesto: false,
      fechaEntrega: presupuesto.fechaEntrega || this.presupuestos.hoy(),
      costoEstimado: presupuesto.sinCosto ? 0 : presupuesto.costo,
      sena: 0,
      sinCostoPresupuesto: false,
      politicaPresupuesto: presupuesto.politica,
      presupuestoGeneral: !!presupuesto.presupuestoGeneral,
      diasPresupuesto: presupuesto.dias || undefined,
      descripcionPresupuesto: presupuesto.detalle,
      historial: [{ fecha: ahora, usuario: 'Sistema', de: null, a: 'En Reparación Interna' }]
    });

    this.presupuestos.update(presupuesto.id, {
      ordenReparacionId: orden.id,
      ordenReparacionNro: orden.nro
    });
    this.presupuestos.registrarEvento(
      presupuesto.id,
      'Convertido a orden directa',
      `Orden #${orden.nro}`
    );
    return orden;
  }
}
