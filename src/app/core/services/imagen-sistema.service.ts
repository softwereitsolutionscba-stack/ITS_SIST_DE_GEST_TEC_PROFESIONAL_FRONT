import { Injectable } from '@angular/core';

/** Imagen del sistema (logo institucional) mostrada junto al usuario en la barra superior. */
@Injectable({ providedIn: 'root' })
export class ImagenSistemaService {
  private readonly storageKey = 'st_imagen_sistema';

  get(): string | null {
    try {
      return localStorage.getItem(this.storageKey) || null;
    } catch {
      return null;
    }
  }

  guardar(dataUrl: string): void {
    try {
      localStorage.setItem(this.storageKey, String(dataUrl ?? ''));
    } catch { /* almacenamiento no disponible */ }
  }

  quitar(): void {
    try {
      localStorage.removeItem(this.storageKey);
    } catch { /* almacenamiento no disponible */ }
  }
}
