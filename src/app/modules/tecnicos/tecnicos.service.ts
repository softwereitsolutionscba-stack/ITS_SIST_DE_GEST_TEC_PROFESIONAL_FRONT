import { hoyISO } from '../../core/utils/fechas.utils';
import { Injectable } from '@angular/core';
import { Almacen } from '../../core/datos/almacen';
import { Tecnico } from './tecnico.model';

export interface TecnicoRequest {
  nombre: string;
  email: string;
  telefono: string;
  especialidades: string[];
  domicilio?: string;
  activo: boolean;
  tipo: 'interno' | 'externo';
  puedeRecibirEquipos?: boolean;
}

@Injectable({ providedIn: 'root' })
export class TecnicosService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): Tecnico[] {
    return this.almacen.lista<Tecnico>('tecnicos');
  }

  /** Catálogo de especialidades: las de base más las agregadas vía "Otro". */
  getEspecialidades(): string[] {
    return this.almacen.especialidades();
  }

  /** Agrega una especialidad nueva al catálogo si todavía no existe (case-insensitive). */
  async addEspecialidad(nombre: string): Promise<void> {
    const nombreTrim = nombre.trim();
    if (!nombreTrim) return;
    if (this.getEspecialidades().some(e => e.toLowerCase() === nombreTrim.toLowerCase())) return;
    await this.almacen.agregarEspecialidad(nombreTrim);
  }

  create(request: TecnicoRequest): Promise<Tecnico> {
    return this.almacen.crear<Tecnico>('tecnicos', {
      ...request,
      puedeRecibirEquipos: request.puedeRecibirEquipos === true,
      fechaIngreso: hoyISO()
    });
  }

  update(id: number, request: TecnicoRequest): Promise<Tecnico> {
    return this.almacen.actualizar<Tecnico>('tecnicos', id, request);
  }

  delete(id: number): Promise<void> {
    return this.almacen.borrar('tecnicos', id);
  }
}
