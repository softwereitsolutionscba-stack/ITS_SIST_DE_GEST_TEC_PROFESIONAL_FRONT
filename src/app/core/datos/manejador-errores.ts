import { ErrorHandler, Injectable } from '@angular/core';

import { ErrorApi } from './api.service';

/** Avisa en pantalla cuando falla un pedido que la pantalla no controló. */
@Injectable()
export class ManejadorErrores extends ErrorHandler {
  private temporizador?: ReturnType<typeof setTimeout>;

  override handleError(error: any): void {
    const original = error?.rejection ?? error;
    if (!(original instanceof ErrorApi)) {
      super.handleError(error);
      return;
    }
    // Con la sesión vencida ya se vuelve al inicio de sesión.
    if (original.estado !== 401) this.mostrar(original.message);
  }

  private mostrar(mensaje: string): void {
    const id = 'aviso-error-api';
    const aviso = document.getElementById(id) ?? document.createElement('div');
    aviso.id = id;
    aviso.setAttribute('role', 'alert');
    aviso.textContent = mensaje;
    aviso.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;max-width:90vw;'
      + 'padding:12px 20px;border-radius:10px;background:#b91c1c;color:#fff;font:600 14px Inter,sans-serif;box-shadow:0 8px 24px #0004';
    document.body.appendChild(aviso);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => aviso.remove(), 6000);
  }
}
