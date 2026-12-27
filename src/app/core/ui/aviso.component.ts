import { Component, EventEmitter, inject, Input, OnChanges, Output } from '@angular/core';

import { AvisosService } from './avisos.service';

/**
 * Pasa el mensaje de una pantalla al cartelito de la esquina:
 * `<app-aviso [(texto)]="mensaje" [error]="mensajeError" />`.
 */
@Component({ selector: 'app-aviso', standalone: true, template: '' })
export class AvisoComponent implements OnChanges {
  private readonly avisos = inject(AvisosService);

  @Input() texto = '';
  @Input() error = false;
  @Output() textoChange = new EventEmitter<string>();

  ngOnChanges(): void {
    if (!this.texto) return;
    this.avisos.mostrar(this.error ? 'error' : 'success', this.texto);
    // Se vacía para que el mismo mensaje pueda volver a mostrarse más adelante.
    queueMicrotask(() => this.textoChange.emit(''));
  }
}
