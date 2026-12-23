import { Injectable } from '@angular/core';
import { EstadoEnsamblaje, EstadoPresupuesto, Presupuesto, PresupuestoHistorialEntry } from './presupuesto.model';

@Injectable({ providedIn: 'root' })
export class PresupuestosService {
  private readonly storageKey = 'st_presupuestos';

  getAll(): Presupuesto[] {
    const data = localStorage.getItem(this.storageKey);
    const lista: Presupuesto[] = data ? JSON.parse(data) : [];
    return Array.isArray(lista) ? lista : [];
  }

  getById(id: number): Presupuesto | undefined {
    return this.getAll().find(p => p.id === id);
  }

  save(presupuesto: Omit<Presupuesto, 'id' | 'nro'>): Presupuesto {
    const lista = this.getAll();
    const nuevo: Presupuesto = {
      id: this.getNextId(lista),
      nro: this.getNextNumber(),
      ...presupuesto,
      historial: presupuesto.historial?.length
        ? presupuesto.historial
        : [{ fecha: new Date().toISOString(), evento: 'Presupuesto generado' }]
    };
    lista.push(nuevo);
    localStorage.setItem(this.storageKey, JSON.stringify(lista));
    return nuevo;
  }

  update(id: number, data: Partial<Omit<Presupuesto, 'id' | 'nro'>>): Presupuesto {
    const lista = this.getAll();
    const idx = lista.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Presupuesto no encontrado');
    lista[idx] = { ...lista[idx], ...data };
    localStorage.setItem(this.storageKey, JSON.stringify(lista));
    return lista[idx];
  }

  registrarEvento(id: number, evento: string, detalle?: string): Presupuesto {
    const lista = this.getAll();
    const idx = lista.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Presupuesto no encontrado');
    const entrada: PresupuestoHistorialEntry = {
      fecha: new Date().toISOString(),
      evento,
      detalle
    };
    lista[idx] = {
      ...lista[idx],
      historial: [...(lista[idx].historial ?? []), entrada]
    };
    localStorage.setItem(this.storageKey, JSON.stringify(lista));
    return lista[idx];
  }

  /** Cambia el estado del presupuesto y deja constancia en el historial. */
  cambiarEstado(id: number, estado: EstadoPresupuesto): Presupuesto {
    const evento = estado === 'Presupuesto a confirmar' ? 'Movido a presupuesto a confirmar'
      : estado === 'Aceptado' ? 'Presupuesto aceptado'
        : estado === 'Rechazado' ? 'Presupuesto rechazado'
          : 'Movido a pendiente';
    this.update(id, { estado });
    this.registrarEvento(id, evento, `Estado: ${estado}`);
    return this.getById(id)!;
  }

  /** Presupuestos confirmados que todavía tienen equipos pendientes de armado. */
  getParaEnsamblar(): Presupuesto[] {
    return this.getAll().filter(p =>
      p.estadoEnsamblaje === 'Pendiente' || p.estadoEnsamblaje === 'En ensamblaje'
    );
  }

  /** Mueve (o avanza) el equipo de un presupuesto en el flujo de ensamblaje. */
  moverAEnsamblar(id: number, estado: EstadoEnsamblaje): Presupuesto {
    this.update(id, {
      estado: 'Aceptado',
      estadoEnsamblaje: estado,
      fechaEnsamblaje: new Date().toISOString()
    });
    const evento = estado === 'Ensamblado'
      ? 'Ensamblaje finalizado'
      : estado === 'En ensamblaje'
        ? 'Ensamblaje iniciado'
        : 'Movido a ensamblar';
    this.registrarEvento(id, evento, `Estado de ensamblaje: ${estado}`);
    return this.getById(id)!;
  }

  delete(id: number): void {
    localStorage.setItem(
      this.storageKey,
      JSON.stringify(this.getAll().filter(p => p.id !== id))
    );
  }

  /** Evita IDs duplicados cuando se guardan dos presupuestos en el mismo milisegundo. */
  private getNextId(lista: Presupuesto[]): number {
    const mayor = lista.reduce((max, p) => (p.id > max ? p.id : max), 0);
    return Math.max(Date.now(), mayor + 1);
  }

  getNextNumber(): number {
    const lista = this.getAll();
    return lista.reduce((max, p) => (p.nro > max ? p.nro : max), 0) + 1;
  }

  hoy(): string {
    return new Date().toLocaleDateString('es-AR');
  }
}
