import { hoyTexto } from '../../core/utils/fechas.utils';
import { Injectable } from '@angular/core';
import { Almacen } from '../../core/datos/almacen';
import { EstadoEnsamblaje, EstadoPresupuesto, Presupuesto, PresupuestoHistorialEntry } from './presupuesto.model';

@Injectable({ providedIn: 'root' })
export class PresupuestosService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): Presupuesto[] {
    return this.almacen.lista<Presupuesto>('presupuestos');
  }

  getById(id: number): Presupuesto | undefined {
    return this.getAll().find(p => p.id === id);
  }

  save(presupuesto: Omit<Presupuesto, 'id' | 'nro'>): Promise<Presupuesto> {
    return this.almacen.crear<Presupuesto>('presupuestos', {
      ...presupuesto,
      historial: presupuesto.historial?.length
        ? presupuesto.historial
        : [{ fecha: new Date().toISOString(), evento: 'Presupuesto generado' }]
    });
  }

  update(id: number, data: Partial<Omit<Presupuesto, 'id' | 'nro'>>): Promise<Presupuesto> {
    return this.almacen.actualizar<Presupuesto>('presupuestos', id, data);
  }

  /** Texto para el cliente, con el enlace para verlo y responderlo sin usuario ni contraseña. */
  mensajeParaCliente(p: Presupuesto, nombre: string): string {
    return `Hola ${nombre}, te compartimos el presupuesto #${p.nro} por ${p.dias} días. ` +
      `Podés verlo y aceptarlo o rechazarlo en: ${window.location.origin}/presupuesto/${p.enlace}`;
  }

  registrarEvento(id: number, evento: string, detalle?: string): Promise<Presupuesto> {
    return this.actualizarConEvento(id, {}, evento, detalle);
  }

  /** Cambia el estado del presupuesto y deja constancia en el historial. */
  cambiarEstado(id: number, estado: EstadoPresupuesto): Promise<Presupuesto> {
    const evento = estado === 'Presupuesto a confirmar' ? 'Movido a presupuesto a confirmar'
      : estado === 'Aceptado' ? 'Presupuesto aceptado'
        : estado === 'Rechazado' ? 'Presupuesto rechazado'
          : 'Movido a pendiente';
    return this.actualizarConEvento(id, { estado }, evento, `Estado: ${estado}`);
  }

  /** Guarda los cambios y su registro en el historial en un solo paso. */
  async actualizarConEvento(id: number, cambios: Partial<Presupuesto>, evento: string, detalle?: string): Promise<Presupuesto> {
    const actual = this.getById(id);
    if (!actual) throw new Error('Presupuesto no encontrado');
    const entrada: PresupuestoHistorialEntry = { fecha: new Date().toISOString(), evento, detalle };
    return this.update(id, { ...cambios, historial: [...(cambios.historial ?? actual.historial ?? []), entrada] });
  }

  /** Presupuestos confirmados que todavía tienen equipos pendientes de armado. */
  getParaEnsamblar(): Presupuesto[] {
    return this.getAll().filter(p =>
      p.estadoEnsamblaje === 'Pendiente' || p.estadoEnsamblaje === 'En ensamblaje'
    );
  }

  /** Mueve (o avanza) el equipo de un presupuesto en el flujo de ensamblaje. */
  moverAEnsamblar(id: number, estado: EstadoEnsamblaje): Promise<Presupuesto> {
    const evento = estado === 'Ensamblado'
      ? 'Ensamblaje finalizado'
      : estado === 'En ensamblaje'
        ? 'Ensamblaje iniciado'
        : 'Movido a ensamblar';
    return this.actualizarConEvento(id, {
      estado: 'Aceptado',
      estadoEnsamblaje: estado,
      fechaEnsamblaje: new Date().toISOString()
    }, evento, `Estado de ensamblaje: ${estado}`);
  }

  delete(id: number): Promise<void> {
    return this.almacen.borrar('presupuestos', id);
  }

  /** Próximo número estimado; el definitivo lo asigna el servidor al guardar. */
  getNextNumber(): number {
    const lista = this.getAll();
    return lista.reduce((max, p) => (p.nro > max ? p.nro : max), 0) + 1;
  }

  hoy(): string {
    return hoyTexto();
  }
}
