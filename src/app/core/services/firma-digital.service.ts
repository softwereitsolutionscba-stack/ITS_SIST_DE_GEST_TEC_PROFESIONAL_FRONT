import { Injectable } from '@angular/core';

/**
 * Firma electrónica/digital visual.
 * No es una firma criptográfica certificada (no hay PKI ni backend);
 * es una imagen de firma + nombre + fecha, persistida en este navegador.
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
  private readonly storageKey = 'st_firma_digital';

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

  /** Guarda la firma de un usuario. */
  guardar(usuario: string, firma: FirmaDigital): void {
    const mapa = this.leerMapa();
    mapa[this.clave(usuario)] = { ...firma, nombre: firma.nombre || usuario };
    this.escribirMapa(mapa);
  }

  /** Quita la firma de un usuario. */
  quitar(usuario: string): void {
    const mapa = this.leerMapa();
    delete mapa[this.clave(usuario)];
    this.escribirMapa(mapa);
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
    try {
      const raw = localStorage.getItem(this.storageKey);
      const parsed = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const mapa: Record<string, FirmaDigital> = {};
      for (const [clave, valor] of Object.entries(parsed as Record<string, unknown>)) {
        if (valor && typeof valor === 'object' && typeof (valor as FirmaDigital).nombre === 'string') {
          mapa[clave] = valor as FirmaDigital;
        }
      }
      return mapa;
    } catch {
      return {};
    }
  }

  private escribirMapa(mapa: Record<string, FirmaDigital>): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(mapa));
    } catch {
      /* almacenamiento no disponible */
    }
  }
}
