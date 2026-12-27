import { Injectable } from '@angular/core';

import { Almacen } from '../../core/datos/almacen';

/** Remito de compra-venta de equipos (datos del comprador + del equipo + importe). */
export interface RemitoCompraventa {
  id: number;
  nro: number;
  fecha: string;
  /** Tipo de operación del remito: compra o venta. */
  operacion?: 'compra' | 'venta';
  /** Cliente/empresa vinculada desde Clientes y Empresas, o desde una orden de trabajo. */
  clienteId?: number;
  /** Orden de trabajo de origen, cuando se vinculó por orden. */
  ordenId?: number;
  /** Comprador (compatibilidad: `nombre` sigue siendo el nombre visible). */
  nombre: string;
  apellido?: string;
  dni?: string;
  telefono?: string;
  domicilio?: string;
  email?: string;
  compradorTipo?: 'persona' | 'empresa';
  compradorNombre?: string;
  compradorApellido?: string;
  compradorRazonSocial?: string;
  compradorCuit?: string;
  compradorContacto?: string;
  compradorDni?: string;
  compradorTelefono?: string;
  compradorEmail?: string;
  compradorDomicilio?: string;
  /** Vendedor: por defecto IT Solutions Software; también puede ser una persona. */
  vendedorTipo?: 'empresa' | 'persona';
  vendedorNombre?: string;
  vendedorApellido?: string;
  vendedorRazonSocial?: string;
  vendedorCuit?: string;
  vendedorContacto?: string;
  vendedorDni?: string;
  vendedorTelefono?: string;
  vendedorEmail?: string;
  vendedorDomicilio?: string;
  tipoEquipo?: string;
  marca?: string;
  modelo?: string;
  serieImei?: string;
  detalle?: string;
  monto: number | null;
  politica?: string;
  emitidoPorNombre?: string;
  creadoEn?: string;
}

type DatosRemito = Omit<RemitoCompraventa, 'id' | 'nro'>;

@Injectable({ providedIn: 'root' })
export class RemitoCompraventaService {
  constructor(private readonly almacen: Almacen) {}

  getAll(): RemitoCompraventa[] {
    return this.almacen.lista<RemitoCompraventa>('remitos');
  }

  getById(id: number): RemitoCompraventa | undefined {
    return this.getAll().find(r => r.id === id);
  }

  save(datos: DatosRemito): Promise<RemitoCompraventa> {
    return this.almacen.crear<RemitoCompraventa>('remitos', { ...datos, creadoEn: new Date().toISOString() });
  }

  update(id: number, datos: Partial<DatosRemito>): Promise<RemitoCompraventa> {
    return this.almacen.actualizar<RemitoCompraventa>('remitos', id, datos);
  }

  delete(id: number): Promise<void> {
    return this.almacen.borrar('remitos', id);
  }
}
