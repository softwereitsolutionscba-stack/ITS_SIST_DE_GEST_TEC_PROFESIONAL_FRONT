import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

import { AuthService } from './auth.service';

/**
 * Modo oscuro. Cada persona elige el suyo y queda recordado en este navegador.
 * Se activa con el atributo `data-oscuro` en la etiqueta html; los colores están en `scss/_oscuro.scss`.
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly auth = inject(AuthService);
  private readonly html = inject(DOCUMENT).documentElement;
  readonly oscuro = signal(false);

  private get clave(): string {
    return `soporte_tema_${this.auth.getCurrentUserId()}`;
  }

  /** Pone el que eligió la persona que inició sesión. */
  aplicar(): void {
    this.mostrar(localStorage.getItem(this.clave) === 'oscuro');
  }

  alternar(): void {
    this.mostrar(!this.oscuro());
    localStorage.setItem(this.clave, this.oscuro() ? 'oscuro' : 'claro');
  }

  /** El ingreso y el seguimiento público son siempre claros. */
  quitar(): void {
    this.mostrar(false);
  }

  private mostrar(oscuro: boolean): void {
    this.oscuro.set(oscuro);
    this.html.toggleAttribute('data-oscuro', oscuro);
  }
}
