import { Injectable } from '@angular/core';

/**
 * Etiqueta del usuario en la barra superior (ej. "ADMINISTRADOR").
 * Si no se configura, se usa el rol del usuario que está usando el sistema.
 */
@Injectable({ providedIn: 'root' })
export class EtiquetaUsuarioService {
  private readonly storageKey = 'st_etiqueta_usuario';

  get(): string {
    try {
      return String(localStorage.getItem(this.storageKey) ?? '').trim();
    } catch {
      return '';
    }
  }

  guardar(valor: string): void {
    try {
      localStorage.setItem(this.storageKey, String(valor ?? '').trim());
    } catch { /* almacenamiento no disponible */ }
  }

  quitar(): void {
    try {
      localStorage.removeItem(this.storageKey);
    } catch { /* almacenamiento no disponible */ }
  }
}
