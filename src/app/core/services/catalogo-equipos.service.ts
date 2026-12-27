import { Injectable } from '@angular/core';
import { Almacen, CatalogoEquipos, CatalogoTipoEquipo } from '../datos/almacen';
import { WorkOrderService } from '../../modules/work-order/work-order.service';
import { RemitoCompraventaService } from '../../modules/gestion-comercial/remito-compraventa.service';

export type { CatalogoEquipos, CatalogoTipoEquipo };

/**
 * Catálogo jerárquico compartido por Órdenes de Trabajo y Remitos de
 * Compra-Venta: Tipo de equipo → Marcas → Modelos.
 *
 * Si se elige "Celular / Motorola / X" y luego "Notebook / Motorola",
 * los modelos de Notebook solo muestran los cargados para ese tipo y marca.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoEquiposService {
  constructor(
    private readonly almacen: Almacen,
    private readonly ordenes: WorkOrderService,
    private readonly remitos: RemitoCompraventaService
  ) {}

  private clave(tipo: string): string {
    return String(tipo ?? '').trim().toLocaleLowerCase('es');
  }

  private claveMarca(marca: string): string {
    return String(marca ?? '').trim().toLocaleLowerCase('es');
  }

  /** Devuelve el catálogo con lo guardado más lo ya usado en órdenes y remitos. */
  getCatalogo(): CatalogoEquipos {
    const catalogo = this.almacen.catalogo();

    const registrar = (tipo?: string, marca?: string, modelo?: string) => {
      const t = String(tipo ?? '').trim();
      if (!t) return;
      const entry = this.asegurarTipo(catalogo, t);
      const m = String(marca ?? '').trim();
      if (m && !entry.marcas.some(x => this.claveMarca(x) === this.claveMarca(m))) {
        entry.marcas.push(m);
      }
      const mod = String(modelo ?? '').trim();
      if (m && mod) {
        const kMarca = this.claveMarca(m);
        const lista = entry.modelosPorMarca[kMarca] ?? [];
        if (!lista.some(x => x.toLocaleLowerCase('es') === mod.toLocaleLowerCase('es'))) {
          entry.modelosPorMarca[kMarca] = [...lista, mod];
        }
      }
    };

    for (const o of this.ordenes.getAll()) {
      registrar(o.tipoEquipo, o.marca, o.modelo);
    }
    for (const r of this.remitos.getAll()) {
      registrar(r.tipoEquipo, r.marca, r.modelo);
    }

    // Ordenar alfabéticamente para mantener el catálogo prolijo.
    for (const t of Object.keys(catalogo)) {
      catalogo[t].marcas.sort((a, b) => a.localeCompare(b, 'es'));
      for (const k of Object.keys(catalogo[t].modelosPorMarca)) {
        catalogo[t].modelosPorMarca[k].sort((a, b) => a.localeCompare(b, 'es'));
      }
    }
    return catalogo;
  }

  getMarcas(tipo?: string): string[] {
    const t = String(tipo ?? '').trim();
    if (!t) return [];
    return this.getCatalogo()[this.clave(t)]?.marcas ?? [];
  }

  getModelos(tipo?: string, marca?: string): string[] {
    const t = String(tipo ?? '').trim();
    const m = String(marca ?? '').trim();
    if (!t || !m) return [];
    return this.getCatalogo()[this.clave(t)]?.modelosPorMarca[this.claveMarca(m)] ?? [];
  }

  async agregarMarca(tipo: string, marca: string): Promise<string[]> {
    const t = String(tipo ?? '').trim();
    const m = String(marca ?? '').trim();
    if (t && m && !this.contiene(this.getMarcas(t), m)) await this.almacen.agregarAlCatalogo(t, m);
    return this.getMarcas(t);
  }

  async agregarModelo(tipo: string, marca: string, modelo: string): Promise<string[]> {
    const t = String(tipo ?? '').trim();
    const m = String(marca ?? '').trim();
    const mod = String(modelo ?? '').trim();
    if (t && m && mod && !this.contiene(this.getModelos(t, m), mod)) await this.almacen.agregarAlCatalogo(t, m, mod);
    return this.getModelos(t, m);
  }

  private contiene(lista: string[], valor: string): boolean {
    return lista.some(x => x.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'));
  }

  /** Al cambiar el tipo o la marca, limpia la selección que ya no corresponde. */
  normalizarSeleccion(tipo: string, marca: string, modelo: string): { marca: string; modelo: string } {
    const marcas = this.getMarcas(tipo);
    const marcaValida = marcas.find(m => this.claveMarca(m) === this.claveMarca(marca)) ?? '';
    const modelos = this.getModelos(tipo, marcaValida);
    const modeloValido = modelos.find(mod => mod.toLocaleLowerCase('es') === String(modelo ?? '').trim().toLocaleLowerCase('es'))
      ?? '';
    return { marca: marcaValida, modelo: modeloValido };
  }

  private asegurarTipo(catalogo: CatalogoEquipos, tipo: string): CatalogoTipoEquipo {
    const k = this.clave(tipo);
    if (!catalogo[k]) catalogo[k] = { marcas: [], modelosPorMarca: {} };
    return catalogo[k];
  }
}
