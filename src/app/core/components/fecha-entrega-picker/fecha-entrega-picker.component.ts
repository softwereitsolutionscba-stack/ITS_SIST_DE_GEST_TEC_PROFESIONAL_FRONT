import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';

interface DiaCalendario {
  numero: number;
  iso: string;
  pasado: boolean;
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

@Component({
  selector: 'app-fecha-entrega-picker',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './fecha-entrega-picker.component.html',
  styleUrls: ['./fecha-entrega-picker.component.scss']
})
export class FechaEntregaPickerComponent implements OnChanges {
  @Input() value = '';
  /** Para filtros y registros de algo que ya ocurrió. */
  @Input() permitirPasados = false;
  @Input() placeholder = 'Seleccioná una fecha';
  @Output() readonly valueChange = new EventEmitter<string>();

  readonly meses = MESES;
  readonly diasSemana = DIAS_SEMANA;

  abierto = false;
  anio = 0;
  mes = 0;
  dias: DiaCalendario[] = [];
  fechaHoy = '';

  constructor() {
    const hoy = this.hoy();
    this.fechaHoy = this.iso(hoy);
    this.colocarMes(hoy.getFullYear(), hoy.getMonth());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value']) {
      const fecha = this.desdeTexto(this.value);
      if (fecha) this.colocarMes(fecha.getFullYear(), fecha.getMonth());
    }
  }

  get tituloMes(): string {
    return `${MESES[this.mes]} ${this.anio}`;
  }

  get fechaSeleccionada(): string {
    return this.desdeTexto(this.value) ? this.iso(this.desdeTexto(this.value)!) : '';
  }

  /** Fecha lista para mostrar (dd/mm/aaaa). */
  get valorTexto(): string {
    const fecha = this.desdeTexto(this.value);
    if (!fecha) return '';
    return `${String(fecha.getDate()).padStart(2, '0')}/${String(fecha.getMonth() + 1).padStart(2, '0')}/${fecha.getFullYear()}`;
  }

  toggle(): void {
    this.abierto = !this.abierto;
    if (this.abierto) {
      const fecha = this.desdeTexto(this.value) ?? this.hoy();
      this.colocarMes(fecha.getFullYear(), fecha.getMonth());
    }
  }

  mesAnterior(): void {
    this.moverMes(-1);
  }

  mesSiguiente(): void {
    this.moverMes(1);
  }

  elegirDia(dia: DiaCalendario): void {
    if (dia.pasado) return;
    this.emitir(dia.iso);
  }

  elegirDias(dias: string): void {
    const cantidad = Number(dias);
    if (!Number.isFinite(cantidad)) return;
    const fecha = this.hoy();
    fecha.setDate(fecha.getDate() + cantidad);
    this.emitir(this.iso(fecha));
  }

  elegirHoy(): void {
    this.emitir(this.fechaHoy);
  }

  limpiar(): void {
    this.emitir('');
  }

  private emitir(iso: string): void {
    this.valueChange.emit(iso);
    this.abierto = false;
  }

  private moverMes(delta: number): void {
    const fecha = new Date(this.anio, this.mes + delta, 1);
    this.colocarMes(fecha.getFullYear(), fecha.getMonth());
  }

  private colocarMes(anio: number, mes: number): void {
    this.anio = anio;
    this.mes = mes;
    const primero = new Date(anio, mes, 1);
    const desplazamiento = (primero.getDay() + 6) % 7;
    const total = new Date(anio, mes + 1, 0).getDate();
    const dias: DiaCalendario[] = [];

    for (let i = 0; i < desplazamiento; i++) {
      dias.push({ numero: 0, iso: '', pasado: true });
    }
    for (let numero = 1; numero <= total; numero++) {
      const iso = this.iso(new Date(anio, mes, numero));
      dias.push({ numero, iso, pasado: !this.permitirPasados && iso < this.fechaHoy });
    }
    this.dias = dias;
  }

  private hoy(): Date {
    const ahora = new Date();
    return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  }

  private iso(fecha: Date): string {
    const anio = String(fecha.getFullYear()).padStart(4, '0');
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }

  private desdeTexto(texto: string): Date | undefined {
    if (!texto) return undefined;
    const partes = texto.split(/[-/]/).map(Number);
    if (partes.length !== 3 || partes.some(parte => !Number.isFinite(parte))) return undefined;
    const [a, b, c] = partes;
    const esIso = texto.includes('-');
    const anio = esIso ? a : c;
    const mes = b - 1;
    const dia = esIso ? c : a;
    const fecha = new Date(anio, mes, dia);
    if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes || fecha.getDate() !== dia) {
      return undefined;
    }
    return fecha;
  }
}
