import { Injectable } from '@angular/core';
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

const ESPECIALIDADES_BASE = [
  'Técnico en Informática',
  'Técnico en Impresoras',
  'Técnico en Celulares',
  'Técnico en Redes',
  'Software',
  'General',
];

@Injectable({ providedIn: 'root' })
export class TecnicosService {
  private readonly key = 'st_tecnicos';
  private readonly especialidadesKey = 'st_tecnico_especialidades';

  getAll(): Tecnico[] {
    const data = localStorage.getItem(this.key);
    return data ? JSON.parse(data) : [];
  }

  /** Catálogo de especialidades: las de base más las agregadas vía "Otro". */
  getEspecialidades(): string[] {
    const data = localStorage.getItem(this.especialidadesKey);
    const custom: string[] = data ? JSON.parse(data) : [];
    return [...ESPECIALIDADES_BASE, ...custom];
  }

  /** Agrega una especialidad nueva al catálogo si todavía no existe (case-insensitive). */
  addEspecialidad(nombre: string): void {
    const nombreTrim = nombre.trim();
    if (!nombreTrim) return;
    const actuales = this.getEspecialidades();
    if (actuales.some(e => e.toLowerCase() === nombreTrim.toLowerCase())) return;
    const data = localStorage.getItem(this.especialidadesKey);
    const custom: string[] = data ? JSON.parse(data) : [];
    custom.push(nombreTrim);
    localStorage.setItem(this.especialidadesKey, JSON.stringify(custom));
  }

  create(request: TecnicoRequest): Tecnico {
    const list = this.getAll();
    const nuevo: Tecnico = {
      id: Date.now(),
      nombre: request.nombre,
      email: request.email,
      telefono: request.telefono,
      especialidades: request.especialidades,
      domicilio: request.domicilio,
      activo: request.activo,
      tipo: request.tipo,
      puedeRecibirEquipos: request.puedeRecibirEquipos === true,
      fechaIngreso: new Date().toISOString().slice(0, 10)
    };
    list.push(nuevo);
    localStorage.setItem(this.key, JSON.stringify(list));
    return nuevo;
  }

  update(id: number, request: TecnicoRequest): Tecnico {
    const list = this.getAll();
    const idx = list.findIndex(t => t.id === id);
    if (idx === -1) throw new Error('Técnico no encontrado');
    list[idx] = { ...list[idx], ...request };
    localStorage.setItem(this.key, JSON.stringify(list));
    return list[idx];
  }

  delete(id: number): void {
    const list = this.getAll().filter(t => t.id !== id);
    localStorage.setItem(this.key, JSON.stringify(list));
  }
}
