import { Injectable } from '@angular/core';

export type TipoLogoEmpresa = 'image/png' | 'image/jpeg';

export interface LogoEmpresa {
  dataUrl: string;
  nombre: string;
  tipo: TipoLogoEmpresa;
  actualizadoEn: string;
}

/** Logo de la empresa contratante, persistido en este navegador. */
@Injectable({ providedIn: 'root' })
export class LogoEmpresaService {
  private readonly storageKey = 'st_logo_empresa';
  private readonly maxBytes = 2 * 1024 * 1024;
  private readonly tipos: TipoLogoEmpresa[] = ['image/png', 'image/jpeg'];
  private readonly patronDataUrl = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=\s]+$/;

  get(): LogoEmpresa | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;
      const logo = JSON.parse(raw) as Partial<LogoEmpresa>;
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

  guardar(logo: LogoEmpresa): LogoEmpresa {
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

    try {
      localStorage.setItem(this.storageKey, JSON.stringify(normalizado));
    } catch {
      throw new Error('No hay espacio para guardar el logo. Probá con una imagen más chica.');
    }
    return normalizado;
  }

  quitar(): void {
    localStorage.removeItem(this.storageKey);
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
