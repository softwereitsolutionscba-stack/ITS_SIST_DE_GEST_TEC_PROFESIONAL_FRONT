import { CommonModule } from '@angular/common';
import { Component, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SelectModernoOption {
  value: any;
  label: string;
  icon?: string;
}

@Component({
  selector: 'app-select-moderno',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => SelectModernoComponent),
    multi: true
  }],
  templateUrl: './select-moderno.component.html',
  styleUrls: ['./select-moderno.component.scss']
})
export class SelectModernoComponent implements ControlValueAccessor {
  @Input() options: SelectModernoOption[] = [];
  @Input() placeholder = 'Seleccioná...';
  @Input() searchPlaceholder = 'Filtrar...';
  @Input() header = 'Opciones registradas';
  @Input() icon = 'arrow_drop_down';
  @Input() disabled = false;
  @Input() error = false;
  @Input() showSearch = true;

  value: any = null;
  abierto = false;
  busqueda = '';

  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: any): void { this.value = value; }
  registerOnChange(fn: (value: any) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(deshabilitado: boolean): void { this.disabled = deshabilitado; }

  get etiqueta(): string {
    return this.options.find(o => o.value === this.value)?.label ?? this.placeholder;
  }

  get iconoSeleccionado(): string {
    return this.options.find(o => o.value === this.value)?.icon ?? this.icon;
  }

  get esPlaceholder(): boolean {
    return this.value === null || this.value === undefined || this.value === '';
  }

  get opcionesFiltradas(): SelectModernoOption[] {
    const q = this.busqueda.trim().toLocaleLowerCase('es');
    if (!q) return this.options;
    return this.options.filter(o => o.label.toLocaleLowerCase('es').includes(q));
  }

  toggle(): void {
    if (this.disabled) return;
    this.abierto = !this.abierto;
    if (!this.abierto) this.busqueda = '';
  }

  cerrar(): void {
    this.abierto = false;
    this.busqueda = '';
    this.onTouched();
  }

  elegir(opcion: SelectModernoOption): void {
    this.value = opcion.value;
    this.onChange(opcion.value);
    this.onTouched();
    this.abierto = false;
    this.busqueda = '';
  }
}
