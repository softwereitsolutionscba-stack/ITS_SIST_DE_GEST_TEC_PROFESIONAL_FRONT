import { inject, Injectable } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { ConfirmacionService } from './confirmacion.service';

export interface PantallaConCambios {
  tieneCambiosSinGuardar(): boolean;
}

/** Avisa antes de abandonar una pantalla con datos sin guardar. */
@Injectable({ providedIn: 'root' })
export class CambiosSinGuardarService {
  private readonly confirmacion = inject(ConfirmacionService);
  private pantalla: PantallaConCambios | null = null;

  registrar(pantalla: PantallaConCambios): void {
    this.pantalla = pantalla;
  }

  quitar(pantalla: PantallaConCambios): void {
    if (this.pantalla === pantalla) this.pantalla = null;
  }

  async puedeSalir(): Promise<boolean> {
    if (!this.pantalla?.tieneCambiosSinGuardar()) return true;
    return this.confirmacion.preguntar({
      titulo: 'Tenés cambios sin guardar',
      detalle: '¿Salir igual? Lo que escribiste se va a perder.',
      aceptar: 'Salir sin guardar',
      cancelar: 'Quedarme',
      peligro: true,
    });
  }
}

export const cambiosSinGuardarGuard: CanDeactivateFn<PantallaConCambios> = () =>
  // Sin sesión ya no se puede guardar: quedarse no serviría.
  !inject(AuthService).isLoggedIn() || inject(CambiosSinGuardarService).puedeSalir();
