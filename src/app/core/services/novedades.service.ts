import { ChangeDetectorRef, computed, DestroyRef, inject, Injectable, Signal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Almacen, Recurso } from '../datos/almacen';
import { AlmacenApi } from '../datos/almacen-api.service';
import { ConfirmacionService } from '../ui/confirmacion.service';
import { AuthService } from './auth.service';

const CADA_MS = 5_000;
const ESPERA_MAXIMA_MS = 8_000;

/** Pregunta cada pocos segundos si otra persona cambió algo y, si es así, trae los datos sin interrumpir. */
@Injectable({ providedIn: 'root' })
export class NovedadesService {
  private readonly auth = inject(AuthService);
  private readonly almacen = inject(AlmacenApi);

  /** Los datos ya están actualizados: cada pantalla vuelve a leer lo suyo. */
  readonly llegaron = new Subject<void>();
  /** Quiénes más tienen abierto para editar el mismo registro que esta pantalla. */
  readonly tambien = signal<string[]>([]);

  private readonly pantalla = Math.random().toString(36).slice(2);
  private editando?: string;
  private consultando = false;
  private temporizador?: ReturnType<typeof setInterval>;
  private readonly alVolver = () => void this.consultar();

  iniciar(): void {
    if (this.temporizador) return;
    this.temporizador = setInterval(() => void this.consultar(), CADA_MS);
    window.addEventListener('focus', this.alVolver);
  }

  detener(): void {
    clearInterval(this.temporizador);
    this.temporizador = undefined;
    window.removeEventListener('focus', this.alVolver);
  }

  editar(registro: string): void {
    this.editando = registro;
    this.tambien.set([]);
    void this.consultar();
  }

  dejarDeEditar(registro: string): void {
    if (this.editando !== registro) return;
    this.editando = undefined;
    this.tambien.set([]);
    void this.consultar();
  }

  /** Usa fetch para no mostrar «Cargando...». Si falla no avisa: se vuelve a intentar en unos segundos. */
  async consultar(): Promise<void> {
    const token = this.auth.getToken();
    // Con la pestaña tapada solo hace falta seguir avisando qué se está editando.
    if (this.consultando || !token || (document.hidden && !this.editando)) return;
    this.consultando = true;
    const editando = this.editando;
    try {
      const respuesta = await fetch(environment.apiUrl + '/novedades', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pantalla: this.pantalla, editando }),
      });
      if (!respuesta.ok) return;
      const { version, tambien } = await respuesta.json() as { version: number; tambien: string[] };
      if (editando === this.editando) this.tambien.set(tambien);
      if (this.almacen.datos.version !== version && await this.almacen.actualizarSinAviso()) this.llegaron.next();
    } catch {
      // Sin conexión: lo informa el pie del sistema.
    } finally {
      this.consultando = false;
    }
    // Se abrió o cerró una edición mientras se esperaba la respuesta.
    if (editando !== this.editando) await this.consultar();
  }
}

/** Vuelve a leer los datos de la pantalla cuando otra persona cambió algo. Se llama desde el constructor. */
export function alHaberNovedades(leer: () => void): void {
  const pantalla = inject(ChangeDetectorRef);
  inject(NovedadesService).llegaron.pipe(takeUntilDestroyed()).subscribe(() => {
    leer();
    pantalla.markForCheck();
  });
}

/** Lo que cambia por acciones que no se pisan al guardar el formulario. */
const APARTE = ['historial', 'pagos'];

/** Evita que dos personas se pisen al editar el mismo registro. Se crea como campo de la pantalla. */
export class ControlEdicion {
  private readonly almacen = inject(Almacen);
  private readonly novedades = inject(NovedadesService);
  private readonly confirmacion = inject(ConfirmacionService);
  private id?: number;
  private abierto = '';
  private comprobando = false;

  /** Otra persona guardó cambios desde que se abrió el formulario. */
  readonly cambio = signal(false);
  readonly tambien: Signal<string> = computed(() => this.novedades.tambien().join(', '));

  /** `nombre` completa la frase: «esta orden», «este presupuesto». */
  constructor(private readonly recurso: Recurso, readonly nombre: string) {
    alHaberNovedades(() => this.cambio.set(this.distinto()));
    inject(DestroyRef).onDestroy(() => { if (this.id) this.novedades.dejarDeEditar(this.registro); });
  }

  abrir(id: number): void {
    this.id = id;
    this.abierto = this.copia();
    this.novedades.editar(this.registro);
  }

  /** Antes de guardar vuelve a mirar el servidor. Si hubo cambios, decide la persona. */
  async puedeGuardar(): Promise<boolean> {
    if (!this.id) return true;
    if (this.comprobando) return false;
    this.comprobando = true;
    try {
      // Si no hay conexión, el error lo muestra el guardado.
      await this.almacen.refrescar().then(() => this.novedades.llegaron.next(), () => undefined);
      if (!this.distinto()) return true;
      this.cambio.set(true);
      const acepta = await this.confirmacion.preguntar({
        titulo: 'Otra persona guardó cambios', nombre: `Mientras editabas ${this.nombre}`,
        detalle: 'Si guardás igual, lo que cambió esa persona se reemplaza por lo que ves en tu pantalla.',
        aceptar: 'Guardar igual', cancelar: 'No guardar', peligro: true,
      });
      if (acepta) {
        this.abierto = this.copia();
        this.cambio.set(false);
      }
      return acepta;
    } finally {
      this.comprobando = false;
    }
  }

  private get registro(): string {
    return `${this.recurso}/${this.id}`;
  }

  private distinto(): boolean {
    return !!this.id && this.copia() !== this.abierto;
  }

  private copia(): string {
    const registro = this.almacen.lista<Record<string, unknown> & { id: number }>(this.recurso).find(x => x.id === this.id);
    return JSON.stringify(registro, (campo, valor) => APARTE.includes(campo) ? undefined : valor);
  }
}
