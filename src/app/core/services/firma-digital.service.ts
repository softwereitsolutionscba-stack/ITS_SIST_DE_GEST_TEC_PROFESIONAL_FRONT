import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

/**
 * Firma electrónica/digital visual.
 * No es una firma criptográfica certificada (no hay PKI);
 * es una imagen de firma + nombre + fecha.
 */
export interface FirmaDigital {
  /** Imagen de la firma (data URL PNG). */
  dataUrl?: string;
  /** Nombre/aclaración de quien firma. */
  nombre: string;
  /** Rol o calidad con que firma (ej. "Emisor", "Cliente", "Quien recibe"). */
  rol?: string;
  /** Momento de la firma (ISO). */
  fecha?: string;
}

/** Firma persistida de un usuario. */
@Injectable({ providedIn: 'root' })
export class FirmaDigitalService {
  constructor(private readonly almacen: Almacen) {}

  /** Firma guardada para un usuario (clave normalizada; también por nombre). */
  get(usuario?: string | null): FirmaDigital | null {
    const mapa = this.leerMapa();
    const clave = this.clave(usuario);
    if (mapa[clave]) return mapa[clave];
    // Fallback: coincidir por nombre guardado.
    const porNombre = Object.values(mapa).find(f => this.clave(f.nombre) === clave);
    if (porNombre) return porNombre;
    // Sin usuario indicado: usar la única firma guardada.
    if (clave === '_sistema') {
      const valores = Object.values(mapa);
      return valores.length ? valores[0] : null;
    }
    return null;
  }

  /** ¿El usuario tiene una firma guardada? */
  tieneFirma(usuario?: string | null): boolean {
    return !!this.get(usuario);
  }

  /**
   * Construye una firma lista para imprimir: nombre + rol + fecha actual +
   * imagen guardada del usuario (si existe).
   */
  firmar(usuario?: string | null, rol?: string, nombreVisible?: string): FirmaDigital {
    const guardada = this.get(usuario);
    return {
      dataUrl: guardada?.dataUrl,
      nombre: nombreVisible?.trim() || guardada?.nombre || usuario || 'Usuario',
      rol,
      fecha: new Date().toISOString()
    };
  }

  /** Formatea la fecha de firma para mostrar. */
  fechaBonita(fecha?: string): string {
    if (!fecha) return '';
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private clave(usuario?: string | null): string {
    return String(usuario ?? '').trim().toLowerCase() || '_sistema';
  }

  private leerMapa(): Record<string, FirmaDigital> {
    return Object.fromEntries(this.almacen.firmas().map(f => [this.clave(f.nombreUsuario), f]));
  }
}
