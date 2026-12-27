import { Pipe, PipeTransform } from '@angular/core';

import { formatearFechaDocumento } from './fechas.utils';

/** Muestra una fecha como día/mes/año: `{{ orden.fechaEntrega | fecha:'Sin definir' }}`. */
@Pipe({ name: 'fecha', standalone: true })
export class FechaPipe implements PipeTransform {
  transform(valor?: string | null, vacio = '—'): string {
    if (!valor?.trim()) return vacio;
    const texto = formatearFechaDocumento(valor);
    return texto === '—' ? valor : texto;
  }
}
