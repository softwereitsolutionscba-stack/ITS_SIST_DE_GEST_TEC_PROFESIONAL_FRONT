import { Injectable } from '@angular/core';
import { Cliente, HistorialEquipo } from './cliente.model';

@Injectable({ providedIn: 'root' })
export class ClientesYEmpresasService {
  private readonly key = 'st_clientes-y-empresas';

  getAll(): Cliente[] {
    const data = localStorage.getItem(this.key);
    const lista: Cliente[] = data ? JSON.parse(data) : [];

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

  create(request: Partial<Cliente>): Cliente {
    const list = this.getAll();
    const nuevo: Cliente = {
      id: Date.now(),
      nombre: request.nombre || '',
      nombres: request.nombres || undefined,
      apellido: request.apellido || undefined,
      email: request.email || '',
      telefono: request.telefono || '',
      domicilio: request.domicilio,
      activo: request.activo ?? true,
      tipo: request.tipo || 'cliente',
      razonSocial: request.razonSocial || undefined,
      contacto: request.contacto || undefined,
      cuit: request.cuit || undefined,
      fechaCreacion: new Date().toISOString().slice(0, 10)
    };
    list.push(nuevo);
    localStorage.setItem(this.key, JSON.stringify(list));
    return nuevo;
  }

  update(id: number, request: Partial<Cliente>): Cliente {
    const list = this.getAll();
    const idx = list.findIndex(c => c.id === id);
    if (idx === -1) throw new Error('Cliente/Empresa no encontrado');
    list[idx] = { ...list[idx], ...request };
    localStorage.setItem(this.key, JSON.stringify(list));
    return list[idx];
  }

  delete(id: number): void {
    const list = this.getAll().filter(c => c.id !== id);
    localStorage.setItem(this.key, JSON.stringify(list));
  }
}
