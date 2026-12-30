import { hoyISO } from '../../core/utils/fechas.utils';
import { Injectable } from '@angular/core';
import { Almacen } from '../../core/datos/almacen';
import { Cliente } from './cliente.model';

const soloNumeros = (valor?: string) => String(valor ?? '').replace(/\D/g, '');

/** Deja el teléfono comparable: sin +54, 9, 0 ni 15. «0351 15-5550101» y «+54 9 351 555-0101» son el mismo. */
function telefonoComparable(valor?: string): string {
  let n = soloNumeros(valor);
  if (n.length > 10) n = n.replace(/^54/, '');
  if (n.length > 10) n = n.replace(/^9/, '');
  n = n.replace(/^0/, '');
  return n.length === 12 ? n.replace(/^(\d{2,4})15(\d{6,8})$/, (todo, zona, resto) => (zona + resto).length === 10 ? zona + resto : todo) : n;
}

export type DatoRepetido = 'DNI' | 'CUIT' | 'teléfono';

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

  /** Cliente ya cargado con el mismo DNI, CUIT o teléfono. El DNI también se busca en sus órdenes. */
  buscarRepetido(datos: { dni?: string; cuit?: string; telefono?: string }): { cliente: Cliente; por: DatoRepetido } | null {
    const lista = this.almacen.lista<Cliente>('clientes');
    const dni = soloNumeros(datos.dni), cuit = soloNumeros(datos.cuit), telefono = telefonoComparable(datos.telefono);

    if (dni.length >= 6) {
      const orden = () => this.almacen.lista<{ clienteId?: number; dni?: string }>('ordenes')
        .find(o => o.clienteId && soloNumeros(o.dni) === dni);
      const cliente = lista.find(c => soloNumeros(c.dni) === dni) ?? lista.find(c => c.id === orden()?.clienteId && !c.dni);
      if (cliente) return { cliente, por: 'DNI' };
    }
    if (cuit.length >= 10) {
      const cliente = lista.find(c => soloNumeros(c.cuit) === cuit);
      if (cliente) return { cliente, por: 'CUIT' };
    }
    if (telefono.length >= 6) {
      const cliente = lista.find(c => telefonoComparable(c.telefono) === telefono);
      if (cliente) return { cliente, por: 'teléfono' };
    }
    return null;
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
