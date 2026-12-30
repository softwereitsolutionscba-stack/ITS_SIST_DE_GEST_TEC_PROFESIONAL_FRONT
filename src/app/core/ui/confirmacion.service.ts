import { Injectable, signal } from '@angular/core';

export interface Confirmacion {
  titulo: string;
  /** Lo que se borra o cambia; se muestra destacado. */
  nombre?: string;
  detalle?: string;
  aceptar?: string;
  cancelar?: string;
  /** Botón rojo, para lo que borra o cierra algo. */
  peligro?: boolean;
}

/** Cartel propio de confirmación; reemplaza al del navegador. */
@Injectable({ providedIn: 'root' })
export class ConfirmacionService {
  private responder?: (acepta: boolean) => void;
  readonly pendiente = signal<Confirmacion | null>(null);

  preguntar(confirmacion: Confirmacion): Promise<boolean> {
    this.resolver(false);
    this.pendiente.set(confirmacion);
    return new Promise(resolve => this.responder = resolve);
  }

  /** Sin `detalle` avisa que va a la papelera; lo que no pasa por ella tiene que aclararlo. */
  eliminar(titulo: string, nombre: string, detalle = 'Queda 30 días en la Papelera, donde un administrador lo puede recuperar.'): Promise<boolean> {
    return this.preguntar({ titulo, nombre, detalle, aceptar: 'Eliminar', peligro: true });
  }

  resolver(acepta: boolean): void {
    const responder = this.responder;
    this.responder = undefined;
    this.pendiente.set(null);
    responder?.(acepta);
  }
}
