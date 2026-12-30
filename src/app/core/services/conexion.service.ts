import { Injectable, OnDestroy, signal } from '@angular/core';

import { environment } from '../../../environments/environment';

const CADA_MS = 30_000;
const ESPERA_MAXIMA_MS = 8_000;

/** Comprueba cada tanto que el servidor y su base respondan. */
@Injectable({ providedIn: 'root' })
export class ConexionService implements OnDestroy {
  readonly conectado = signal(true);
  private temporizador?: ReturnType<typeof setInterval>;
  private readonly alCambiar = () => void this.comprobar();

  iniciar(): void {
    if (this.temporizador) return;
    this.temporizador = setInterval(() => { if (!document.hidden) void this.comprobar(); }, CADA_MS);
    ['online', 'offline', 'focus'].forEach(e => window.addEventListener(e, this.alCambiar));
    void this.comprobar();
  }

  detener(): void {
    clearInterval(this.temporizador);
    this.temporizador = undefined;
    ['online', 'offline', 'focus'].forEach(e => window.removeEventListener(e, this.alCambiar));
  }

  ngOnDestroy(): void { this.detener(); }

  /** Usa fetch para no mostrar «Cargando...» ni pasar por el control de sesión. */
  async comprobar(): Promise<void> {
    try {
      const respuesta = await fetch(environment.apiUrl + '/health', { cache: 'no-store', signal: AbortSignal.timeout(ESPERA_MAXIMA_MS) });
      this.conectado.set(respuesta.ok && (await respuesta.json())?.ok === true);
    } catch {
      this.conectado.set(false);
    }
  }
}
