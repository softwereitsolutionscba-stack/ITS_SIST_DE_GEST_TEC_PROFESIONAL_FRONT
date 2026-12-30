import { Injectable, signal } from '@angular/core';

interface EventoInstalar extends Event {
  prompt(): Promise<unknown>;
}

/** Ofrece instalar el sistema cuando el navegador lo permite. */
@Injectable({ providedIn: 'root' })
export class InstalacionService {
  private evento?: EventoInstalar;
  readonly disponible = signal(false);

  /** El navegador avisa una sola vez, al abrir la página: hay que escucharlo desde el arranque. */
  escuchar(): void {
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.evento = e as EventoInstalar;
      this.disponible.set(true);
    });
    window.addEventListener('appinstalled', () => this.disponible.set(false));
  }

  async instalar(): Promise<void> {
    const evento = this.evento;
    this.evento = undefined;
    this.disponible.set(false);
    await evento?.prompt();
  }
}
