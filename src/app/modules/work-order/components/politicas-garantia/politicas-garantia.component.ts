import { CommonModule } from '@angular/common';
import { Component, Input, ViewEncapsulation } from '@angular/core';

import { PoliticaGarantiaService } from '../../../../core/services/politica-garantia.service';
import { WorkOrder } from '../../work-order.service';

/**
 * Texto único de políticas de garantía, reutilizado por el comprobante de la orden
 * y por el remito de retiro. Se edita solo desde Configuración.
 */
@Component({
  selector: 'app-politicas-garantia',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './politicas-garantia.component.html',
  styleUrls: ['./politicas-garantia.component.scss'],
  encapsulation: ViewEncapsulation.None
})
export class PoliticasGarantiaComponent {
  /** Se conserva por compatibilidad; la política ya no se edita por orden. */
  @Input() orden: WorkOrder | null = null;

  constructor(private politicaGarantiaService: PoliticaGarantiaService) {}

  /** Política global editada únicamente desde Configuración. */
  get politicaGarantia(): string {
    return this.politicaGarantiaService.getPolitica();
  }
}
