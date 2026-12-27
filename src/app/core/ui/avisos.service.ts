import { Injectable, signal } from '@angular/core';

export type TipoAviso = 'success' | 'error';

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  texto: string;
}

const DURACION_MS: Record<TipoAviso, number> = { success: 4000, error: 7000 };

/** Cartelitos de la esquina: verdes si salió bien, rojos si hubo un problema. */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private siguienteId = 1;
  readonly avisos = signal<Aviso[]>([]);

  mostrar(tipo: TipoAviso, texto: string): void {
    const aviso = { id: this.siguienteId++, tipo, texto };
    // Un texto repetido reemplaza al anterior; se ven como mucho los tres últimos.
    this.avisos.update(lista => [...lista.filter(a => a.texto !== texto), aviso].slice(-3));
    setTimeout(() => this.cerrar(aviso.id), DURACION_MS[tipo]);
  }

  cerrar(id: number): void {
    this.avisos.update(lista => lista.filter(a => a.id !== id));
  }
}
