import { ErrorHandler, inject, Injectable } from '@angular/core';

import { AvisosService } from '../ui/avisos.service';
import { ErrorApi } from './api.service';

/** Avisa en pantalla cuando falla un pedido que la pantalla no controló. */
@Injectable()
export class ManejadorErrores extends ErrorHandler {
  private readonly avisos = inject(AvisosService);

  override handleError(error: any): void {
    const original = error?.rejection ?? error;
    if (!(original instanceof ErrorApi)) {
      super.handleError(error);
      return;
    }
    // Con la sesión vencida ya se vuelve al inicio de sesión.
    if (original.estado !== 401) this.avisos.mostrar('error', original.message);
  }
}
