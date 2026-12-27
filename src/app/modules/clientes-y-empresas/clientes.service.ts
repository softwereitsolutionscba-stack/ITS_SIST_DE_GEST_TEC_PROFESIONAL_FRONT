import { hoyISO } from '../../core/utils/fechas.utils';
import { Injectable } from '@angular/core';
import { Almacen } from '../../core/datos/almacen';
import { Cliente } from './cliente.model';

@Injectable({ providedIn: 'root' })
export class ClientesYEmpresasService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): Cliente[] {
    const lista = this.almacen.lista<Cliente>('clientes');

    // Deduplicamos por nombre/razón social + teléfono para que no aparezcan
    // clientes repetidos en los desplegables (sin borrar nada de lo guardado).
    const vistos = new Set<string>();
    return lista.filter(c => {
      const nombre = String(c.razonSocial || c.nombre || '').trim().toLocaleLowerCase('es');
      const tel = String(c.telefono || '').replace(/\D/g, '');
      const clave = `${nombre}|${tel}`;
      if (!nombre && !tel) return true;
      if (vistos.has(clave)) return false;
      vistos.add(clave);
      return true;
    });
  }

  create(request: Partial<Cliente>): Promise<Cliente> {
    return this.almacen.crear<Cliente>('clientes', {
      ...request,
      nombre: request.nombre || '',
      email: request.email || '',
      telefono: request.telefono || '',
      activo: request.activo ?? true,
      tipo: request.tipo || 'cliente',
      fechaCreacion: hoyISO()
    });
  }

  update(id: number, request: Partial<Cliente>): Promise<Cliente> {
    return this.almacen.actualizar<Cliente>('clientes', id, request);
  }

  delete(id: number): Promise<void> {
    return this.almacen.borrar('clientes', id);
  }
}
