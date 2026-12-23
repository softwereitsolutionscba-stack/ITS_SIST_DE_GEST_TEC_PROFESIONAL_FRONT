import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Puente para las rutas históricas (/control-interno y /mesa-de-ayuda-soporte).
 * Lleva al módulo único con la pestaña de horas activa sin perder el query.
 */
@Component({
  selector: 'app-redirect-modulo-unificado',
  standalone: true,
  template: ''
})
export class RedirectModuloUnificadoComponent implements OnInit {
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.router.navigate(['/avisos-reportes'], {
      queryParams: { seccion: 'horas' },
      replaceUrl: true
    });
  }
}
