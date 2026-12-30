import { Injectable } from '@angular/core';

import {
  Almacen, CatalogoEquipos, ClaveConfiguracion, FirmaGuardada, Recurso
} from '../app/core/datos/almacen';
import { CLAVE_CONFIGURACION, CLAVE_RECURSO, CONFIGURACION_TEXTO } from '../app/core/datos/datos-locales';

/** Doble de prueba: reemplaza al servidor guardando en localStorage. */
@Injectable()
export class AlmacenLocal extends Almacen {
  lista<T>(recurso: Recurso): T[] {
    return this.leer<T[]>(CLAVE_RECURSO[recurso], []);
  }

  async crear<T>(recurso: Recurso, datos: object): Promise<T> {
    const lista = this.lista<any>(recurso);
    const mayor = (campo: string) => lista.reduce((max, x) => Math.max(max, Number(x[campo]) || 0), 0);
    const conNumero = recurso !== 'clientes' && recurso !== 'tecnicos';
    const nuevo = { ...datos, id: Math.max(Date.now(), mayor('id') + 1), ...(conNumero ? { nro: mayor('nro') + 1 } : {}) };
    this.escribir(CLAVE_RECURSO[recurso], [...lista, nuevo]);
    return nuevo as T;
  }

  async actualizar<T>(recurso: Recurso, id: number, cambios: object): Promise<T> {
    const lista = this.lista<any>(recurso);
    const indice = lista.findIndex(x => x.id === id);
    if (indice === -1) throw new Error('Registro no encontrado.');
    lista[indice] = { ...lista[indice], ...cambios };
    this.escribir(CLAVE_RECURSO[recurso], lista);
    return lista[indice];
  }

  async borrar(recurso: Recurso, id: number): Promise<void> {
    this.escribir(CLAVE_RECURSO[recurso], this.lista<any>(recurso).filter(x => x.id !== id));
  }

  registrarPago<T>(ordenId: number, pago: { fecha: string; importe: number; medio: string }): Promise<T> {
    const pagos = this.lista<any>('ordenes').find(o => o.id === ordenId)?.pagos ?? [];
    return this.actualizar<T>('ordenes', ordenId, { pagos: [...pagos, { ...pago, id: String(pagos.length + 1), usuario: 'Prueba' }] });
  }

  quitarPago<T>(ordenId: number, pagoId: string): Promise<T> {
    const pagos = this.lista<any>('ordenes').find(o => o.id === ordenId)?.pagos ?? [];
    return this.actualizar<T>('ordenes', ordenId, { pagos: pagos.filter((p: any) => p.id !== pagoId) });
  }

  configuracion<T>(clave: ClaveConfiguracion): T | null {
    const local = CLAVE_CONFIGURACION[clave];
    return CONFIGURACION_TEXTO.includes(clave) ? localStorage.getItem(local) as T | null : this.leer<T | null>(local, null);
  }

  async guardarConfiguracion(clave: ClaveConfiguracion, valor: unknown): Promise<void> {
    if (CONFIGURACION_TEXTO.includes(clave)) localStorage.setItem(CLAVE_CONFIGURACION[clave], String(valor));
    else this.escribir(CLAVE_CONFIGURACION[clave], valor);
  }

  async quitarConfiguracion(clave: ClaveConfiguracion): Promise<void> {
    localStorage.removeItem(CLAVE_CONFIGURACION[clave]);
  }

  catalogo(): CatalogoEquipos {
    return this.leer<CatalogoEquipos>('st_catalogo_equipos', {});
  }

  tiposEquipo(): string[] {
    return this.leer<string[]>('tiposEquipo', []);
  }

  async agregarAlCatalogo(tipo: string, marca = '', modelo = ''): Promise<void> {
    if (!marca) return this.escribir('tiposEquipo', [...this.tiposEquipo(), tipo]);
    const catalogo = this.catalogo();
    const entrada = catalogo[tipo.toLocaleLowerCase('es')] ??= { marcas: [], modelosPorMarca: {} };
    if (!entrada.marcas.includes(marca)) entrada.marcas.push(marca);
    if (modelo) (entrada.modelosPorMarca[marca.toLocaleLowerCase('es')] ??= []).push(modelo);
    this.escribir('st_catalogo_equipos', catalogo);
  }

  especialidades(): string[] {
    return ['General', ...this.leer<string[]>('st_tecnico_especialidades', [])];
  }

  async agregarEspecialidad(nombre: string): Promise<void> {
    this.escribir('st_tecnico_especialidades', [...this.leer<string[]>('st_tecnico_especialidades', []), nombre]);
  }

  async refrescar(): Promise<void> {}

  firmas(): FirmaGuardada[] {
    return Object.entries(this.leer<Record<string, FirmaGuardada>>('st_firma_digital', {}))
      .map(([nombreUsuario, firma]) => ({ ...firma, nombreUsuario }));
  }

  private leer<T>(clave: string, porDefecto: T): T {
    try {
      return JSON.parse(localStorage.getItem(clave) ?? 'null') ?? porDefecto;
    } catch {
      return porDefecto;
    }
  }

  private escribir(clave: string, valor: unknown): void {
    localStorage.setItem(clave, JSON.stringify(valor));
  }
}
