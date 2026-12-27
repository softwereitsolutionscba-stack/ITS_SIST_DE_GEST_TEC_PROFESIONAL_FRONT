import { Injectable } from '@angular/core';

import { Almacen } from '../datos/almacen';

export type TipoLogoEmpresa = 'image/png' | 'image/jpeg';

export interface LogoEmpresa {
  dataUrl: string;
  nombre: string;
  tipo: TipoLogoEmpresa;
  actualizadoEn: string;
}

/** Logo de la empresa contratante. */
@Injectable({ providedIn: 'root' })
export class LogoEmpresaService {
  private readonly maxBytes = 2 * 1024 * 1024;
  private readonly tipos: TipoLogoEmpresa[] = ['image/png', 'image/jpeg'];
  private readonly patronDataUrl = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=\s]+$/;

  constructor(private readonly almacen: Almacen) {}

  get(): LogoEmpresa | null {
    try {
      const logo = this.almacen.configuracion<Partial<LogoEmpresa>>('logo-empresa');
      if (!logo) return null;
      const dataUrl = String(logo?.dataUrl ?? '');
      const tipo = this.tipoDe(dataUrl);
      if (!tipo || !this.patronDataUrl.test(dataUrl)) return null;
      return {
        dataUrl,
        nombre: String(logo?.nombre ?? 'logo').slice(0, 120),
        tipo,
        actualizadoEn: String(logo?.actualizadoEn ?? ''),
      };
    } catch {
      return null;
    }
  }

  getDataUrl(): string | null {
    return this.get()?.dataUrl ?? null;
  }

  /** Valida y convierte el archivo elegido sin guardarlo todavía. */
  async prepararArchivo(archivo: File): Promise<LogoEmpresa> {
    if (!archivo) throw new Error('Elegí una imagen para el logo.');
    if (!this.tipos.includes(archivo.type as TipoLogoEmpresa)) {
      throw new Error('El logo debe ser una imagen PNG o JPG.');
    }
    if (archivo.size > this.maxBytes) {
      throw new Error('La imagen del logo no puede superar 2 MB.');
    }

    const dataUrl = await this.leerComoDataUrl(archivo);
    const tipo = this.tipoDe(dataUrl);
    if (!tipo || tipo !== archivo.type || !this.patronDataUrl.test(dataUrl)) {
      throw new Error('No se pudo leer la imagen del logo.');
    }

    return {
      dataUrl,
      nombre: archivo.name.slice(0, 120),
      tipo,
      actualizadoEn: new Date().toISOString(),
    };
  }

  async guardar(logo: LogoEmpresa): Promise<LogoEmpresa> {
    const dataUrl = String(logo?.dataUrl ?? '');
    const tipo = this.tipoDe(dataUrl);
    if (!tipo || !this.patronDataUrl.test(dataUrl)) {
      throw new Error('El logo debe ser una imagen PNG o JPG válida.');
    }

    const normalizado: LogoEmpresa = {
      dataUrl,
      nombre: String(logo?.nombre ?? 'logo').slice(0, 120),
      tipo,
      actualizadoEn: String(logo?.actualizadoEn || new Date().toISOString()),
    };

    await this.almacen.guardarConfiguracion('logo-empresa', normalizado);
    return normalizado;
  }

  quitar(): Promise<void> {
    return this.almacen.quitarConfiguracion('logo-empresa');
  }

  private tipoDe(dataUrl: string): TipoLogoEmpresa | null {
    const valor = String(dataUrl ?? '').toLowerCase();
    if (valor.startsWith('data:image/png;base64,')) return 'image/png';
    if (valor.startsWith('data:image/jpeg;base64,')) return 'image/jpeg';
    return null;
  }

  private leerComoDataUrl(archivo: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(String(lector.result ?? ''));
      lector.onerror = () => reject(new Error('No se pudo leer la imagen del logo.'));
      lector.readAsDataURL(archivo);
    });
  }
}
