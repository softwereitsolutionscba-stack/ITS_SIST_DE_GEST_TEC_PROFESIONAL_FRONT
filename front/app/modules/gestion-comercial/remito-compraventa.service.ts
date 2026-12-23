import { Injectable } from '@angular/core';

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
  private readonly storageKey = 'st_remitos_compraventa';

  getAll(): RemitoCompraventa[] {
    try {
      const raw = localStorage.getItem(this.storageKey);
      const lista = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(lista)) return [];
      return lista.filter((r): r is RemitoCompraventa => !!r && typeof r === 'object');
    } catch {
      return [];
    }
  }

  getById(id: number): RemitoCompraventa | undefined {
    return this.getAll().find(r => r.id === id);
  }

  save(datos: DatosRemito): RemitoCompraventa {
    const lista = this.getAll();
    const nro = lista.reduce((max, r) => (Number.isFinite(Number(r.nro)) && Number(r.nro) > max ? Number(r.nro) : max), 0) + 1;
    const creado: RemitoCompraventa = {
      ...datos,
      id: Math.max(Date.now(), lista.reduce((max, r) => (Number.isFinite(Number(r.id)) && Number(r.id) > max ? Number(r.id) : max), 0) + 1),
      nro,
      creadoEn: new Date().toISOString()
    };
    this.escribir([...lista, creado]);
    return creado;
  }

  update(id: number, datos: Partial<DatosRemito>): RemitoCompraventa {
    const lista = this.getAll();
    const idx = lista.findIndex(r => r.id === id);
    if (idx === -1) throw new Error('Remito de compra-venta no encontrado');
    lista[idx] = { ...lista[idx], ...datos };
    this.escribir(lista);
    return lista[idx];
  }

  delete(id: number): void {
    this.escribir(this.getAll().filter(r => r.id !== id));
  }

  private escribir(lista: RemitoCompraventa[]): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(lista));
    } catch { /* almacenamiento no disponible */ }
  }
}
