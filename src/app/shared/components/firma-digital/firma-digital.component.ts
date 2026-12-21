import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  forwardRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';

import { FirmaDigital } from '../../../core/services/firma-digital.service';

/**
 * Captura de firma digital/electrónica visual.
 * Dibujo a mano (mouse/touch) + nombre + rol; emite `FirmaDigital`.
 * No es una firma criptográfica certificada.
 */
@Component({
  selector: 'app-firma-digital',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './firma-digital.component.html',
  styleUrls: ['./firma-digital.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => FirmaDigitalComponent),
      multi: true
    }
  ]
})
export class FirmaDigitalComponent implements AfterViewInit, OnDestroy, ControlValueAccessor {
  @ViewChild('pad', { static: false }) padRef!: ElementRef<HTMLCanvasElement>;

  /** Nombre sugerido / aclaración. */
  @Input() nombre = '';
  /** Rol o calidad con que firma. */
  @Input() rol = '';
  /** Texto del botón de confirmar. */
  @Input() etiquetaConfirmar = 'Guardar firma';
  /** Alto del lienzo. */
  @Input() alto = 160;

  /** Se emite la firma lista cuando el usuario confirma. */
  @Output() firma = new EventEmitter<FirmaDigital>();
  /** Se emite la data URL cada vez que cambia el trazo. */
  @Output() trazo = new EventEmitter<string | null>();

  dibujando = false;
  tieneTrazo = false;

  private ctx: CanvasRenderingContext2D | null = null;
  private onChange: (value: FirmaDigital | null) => void = () => {};
  private onTouched: () => void = () => {};
  private disabled = false;
  private valorInterno: FirmaDigital | null = null;

  ngAfterViewInit(): void {
    const canvas = this.padRef?.nativeElement;
    if (!canvas) return;
    canvas.height = this.alto;
    this.ctx = canvas.getContext('2d');
    if (this.ctx) {
      this.ctx.lineWidth = 2;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.strokeStyle = '#0f172a';
    }
    this.redimensionar();
    window.addEventListener('resize', this.redimensionar, { passive: true });
    if (this.valorInterno?.dataUrl) this.dibujarImagen(this.valorInterno.dataUrl);
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.redimensionar);
  }

  private redimensionar = (): void => {
    const canvas = this.padRef?.nativeElement;
    if (!canvas || !this.ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const prev = canvas.toDataURL();
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * ratio));
    canvas.height = Math.max(1, Math.floor(this.alto * ratio));
    this.ctx = canvas.getContext('2d');
    if (this.ctx) {
      this.ctx.scale(ratio, ratio);
      this.ctx.lineWidth = 2;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.strokeStyle = '#0f172a';
    }
    if (this.tieneTrazo) this.dibujarImagen(prev);
  };

  // ── Dibujo ─────────────────────────────────────────────
  private posicion(ev: PointerEvent): { x: number; y: number } {
    const canvas = this.padRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  onPointerDown(ev: PointerEvent): void {
    if (this.disabled) return;
    ev.preventDefault();
    this.dibujando = true;
    (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
    const { x, y } = this.posicion(ev);
    this.ctx?.beginPath();
    this.ctx?.moveTo(x, y);
  }

  onPointerMove(ev: PointerEvent): void {
    if (!this.dibujando || this.disabled) return;
    ev.preventDefault();
    const { x, y } = this.posicion(ev);
    this.ctx?.lineTo(x, y);
    this.ctx?.stroke();
    this.tieneTrazo = true;
    this.emitirTrazo();
  }

  onPointerUp(ev: PointerEvent): void {
    if (!this.dibujando) return;
    this.dibujando = false;
    (ev.target as HTMLElement).releasePointerCapture?.(ev.pointerId);
    this.emitirTrazo();
    this.onTouched();
  }

  /** Limpia el lienzo. */
  limpiar(): void {
    const canvas = this.padRef?.nativeElement;
    if (canvas && this.ctx) {
      this.ctx.save();
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.ctx.restore();
    }
    this.tieneTrazo = false;
    this.emitirTrazo();
  }

  /** Data URL PNG del trazo, o null si no hay. */
  dataUrl(): string | null {
    if (!this.tieneTrazo) return null;
    return this.padRef?.nativeElement?.toDataURL('image/png') ?? null;
  }

  /** Construye la firma completa. */
  construir(): FirmaDigital {
    return {
      dataUrl: this.dataUrl() ?? this.valorInterno?.dataUrl,
      nombre: this.nombre?.trim() || this.valorInterno?.nombre || '',
      rol: this.rol || this.valorInterno?.rol,
      fecha: new Date().toISOString()
    };
  }

  /** Confirma y emite la firma. */
  confirmar(): void {
    const firma = this.construir();
    this.valorInterno = firma;
    this.onChange(firma);
    this.onTouched();
    this.firma.emit(firma);
  }

  private emitirTrazo(): void {
    const url = this.dataUrl();
    this.trazo.emit(url);
    const firma = this.construir();
    this.valorInterno = firma;
    this.onChange(firma);
  }

  private dibujarImagen(src: string): void {
    const canvas = this.padRef?.nativeElement;
    if (!canvas || !this.ctx) return;
    const img = new Image();
    img.onload = () => {
      const ctx = this.ctx!;
      const ratio = window.devicePixelRatio || 1;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.scale(ratio, ratio);
    };
    img.src = src;
  }

  // ── ControlValueAccessor ───────────────────────────────
  writeValue(value: FirmaDigital | null): void {
    this.valorInterno = value ?? null;
    this.tieneTrazo = !!value?.dataUrl;
    if (this.ctx) {
      this.limpiar();
      if (value?.dataUrl) { this.dibujarImagen(value.dataUrl); this.tieneTrazo = true; }
    }
  }
  registerOnChange(fn: (value: FirmaDigital | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }
}
