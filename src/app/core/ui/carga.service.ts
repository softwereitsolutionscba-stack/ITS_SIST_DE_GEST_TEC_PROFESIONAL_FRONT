import { Injectable, signal } from '@angular/core';

/** Entre dos guardados seguidos de una misma acción el botón no se libera. */
const ESPERA_ENTRE_GUARDADOS_MS = 150;
/** Un guardado se atribuye al último botón tocado solo si fue recién. */
const VIGENCIA_BOTON_MS = 1500;

/** Sabe si se está cargando o guardando, y marca el botón que inició el guardado. */
@Injectable({ providedIn: 'root' })
export class CargaService {
  private lecturas = 0;
  private escrituras = 0;
  private boton: HTMLElement | null = null;
  private tocadoEn = 0;
  private marcado: HTMLElement | null = null;
  private quitarMarca?: () => void;
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly cargando = signal(false);
  readonly guardando = signal(false);

  empezar(escritura: boolean): void {
    if (!escritura) {
      this.lecturas++;
      this.cargando.set(true);
      return;
    }
    clearTimeout(this.temporizador);
    this.escrituras++;
    this.guardando.set(true);
    if (!this.marcado && this.boton?.isConnected && Date.now() - this.tocadoEn < VIGENCIA_BOTON_MS) this.marcar(this.boton);
  }

  terminar(escritura: boolean): void {
    if (!escritura) {
      this.cargando.set(--this.lecturas > 0);
      return;
    }
    if (--this.escrituras > 0) return;
    this.temporizador = setTimeout(() => {
      this.guardando.set(false);
      this.quitarMarca?.();
    }, ESPERA_ENTRE_GUARDADOS_MS);
  }

  /** Mientras se guarda, ignora otro clic o Enter sobre el mismo control. */
  vigilarBotones(): void {
    let ultimo: Element | null = null;
    const controlar = (evento: Event) => {
      // Los eventos creados por el propio código (descargas, Enter que envía un formulario) no se frenan.
      if (!evento.isTrusted || (evento instanceof KeyboardEvent && evento.key !== 'Enter')) return;
      const origen = evento.target as Element;
      const control = origen.closest?.('button, a, [role=button]') ?? origen;
      if (this.guardando() && (control === ultimo || control === this.marcado)) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
        return;
      }
      ultimo = control;
      this.tocadoEn = Date.now();
      // Al aceptar un cartel de confirmación, el que queda guardando es el botón que lo abrió.
      if (!control.closest('[data-confirmacion]')) this.boton = control.closest('button');
    };
    ['click', 'keydown'].forEach(tipo => document.addEventListener(tipo, controlar, { capture: true }));
  }

  private marcar(boton: HTMLElement): void {
    const texto = Array.from(boton.childNodes)
      .filter(n => !(n instanceof Element && n.classList.contains('material-symbols-outlined')))
      .map(n => n.textContent ?? '').join('').trim();
    const estilo = getComputedStyle(boton);
    const capa = document.createElement('span');
    capa.className = 'guardando-capa';
    capa.style.color = estilo.color;
    capa.append(document.createElement('i'), /^guardar/i.test(texto) ? 'Guardando...' : '');

    const anterior = { position: boton.style.position, minWidth: boton.style.minWidth };
    if (estilo.position === 'static') boton.style.position = 'relative';
    if (capa.textContent) boton.style.minWidth = `${Math.max(boton.offsetWidth, 132)}px`;
    boton.append(capa);
    boton.classList.add('guardando');
    boton.setAttribute('aria-busy', 'true');

    this.marcado = boton;
    this.quitarMarca = () => {
      capa.remove();
      boton.classList.remove('guardando');
      boton.removeAttribute('aria-busy');
      Object.assign(boton.style, anterior);
      this.marcado = null;
      this.quitarMarca = undefined;
    };
  }
}
