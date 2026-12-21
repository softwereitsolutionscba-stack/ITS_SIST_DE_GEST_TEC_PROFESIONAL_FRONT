import { CommonModule } from '@angular/common';
import {
  Component, ElementRef, EventEmitter, forwardRef, HostListener,
  Input, OnChanges, Output, SimpleChanges
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface AppSelectOption {
  value: any;
  label: string;
  disabled?: boolean;
  group?: string;
  dot?: string; // css color for dot indicator
  description?: string;
}

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app-select.component.html',
  styleUrls: ['./app-select.component.scss'],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => AppSelectComponent),
    multi: true
  }]
})
export class AppSelectComponent implements ControlValueAccessor, OnChanges {
  @Input() options: AppSelectOption[] = [];
  @Input() placeholder = 'Seleccionar...';
  @Input() searchable = false;
  @Input() multiple = false;
  @Input() disabled = false;
  @Input() error = false;
  @Input() loading = false;
  @Input() clearable = false;
  @Input() emptyMessage = 'Sin resultados';
  @Input() labelKey = 'label';
  @Input() valueKey = 'value';
  @Input() maxPanelHeight = 280;
  @Output() selectionChange = new EventEmitter<any>();

  open = false;
  search = '';
  activeIndex = -1;
  value: any = this.multiple ? [] : null;

  private onChange: any = () => {};
  private onTouched: any = () => {};

  constructor(private el: ElementRef<HTMLElement>) {}

  ngOnChanges(_: SimpleChanges): void {
    if (!this.multiple && this.value != null && !this.options.some(o => this.same(o.value, this.value))) {
      // keep value; may be externally set
    }
  }

  get filtered(): AppSelectOption[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.options;
    return this.options.filter(o => (o.label || '').toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q));
  }

  get grouped(): { group: string; items: AppSelectOption[] }[] {
    const items = this.filtered;
    const hasGroups = items.some(i => i.group);
    if (!hasGroups) return [{ group: '', items }];
    const map = new Map<string, AppSelectOption[]>();
    for (const it of items) {
      const g = it.group || 'Otros';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(it);
    }
    return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
  }

  get selectedOptions(): AppSelectOption[] {
    if (this.multiple) return this.options.filter(o => (this.value as any[]).some(v => this.same(v, o.value)));
    const o = this.options.find(o => this.same(o.value, this.value));
    return o ? [o] : [];
  }

  get displayLabel(): string {
    if (this.multiple) return '';
    return this.selectedOptions[0]?.label || '';
  }

  get hasValue(): boolean {
    return this.multiple ? Array.isArray(this.value) && this.value.length > 0 : this.value !== null && this.value !== undefined && this.value !== '';
  }

  writeValue(val: any): void {
    if (this.multiple) this.value = Array.isArray(val) ? [...val] : [];
    else this.value = val;
    this.activeIndex = -1;
  }
  registerOnChange(fn: any): void { this.onChange = fn; }
  registerOnTouched(fn: any): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }

  toggle(): void {
    if (this.disabled || this.loading) return;
    this.open ? this.close() : this.openPanel();
  }

  openPanel(): void {
    if (this.disabled) return;
    this.open = true;
    this.search = '';
    this.activeIndex = this.filtered.findIndex(o => this.isSelected(o));
    setTimeout(() => {
      const input = this.el.nativeElement.querySelector<HTMLInputElement>('.as-search-input');
      input?.focus();
    });
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.search = '';
    this.activeIndex = -1;
    this.onTouched();
  }

  selectOption(opt: AppSelectOption, ev?: Event): void {
    ev?.stopPropagation();
    if (opt.disabled) return;
    if (this.multiple) {
      const arr = Array.isArray(this.value) ? [...this.value] : [];
      const idx = arr.findIndex(v => this.same(v, opt.value));
      if (idx >= 0) arr.splice(idx, 1); else arr.push(opt.value);
      this.value = arr;
      this.onChange(arr);
      this.selectionChange.emit(arr);
    } else {
      this.value = opt.value;
      this.onChange(opt.value);
      this.selectionChange.emit(opt.value);
      this.close();
    }
  }

  removeValue(val: any, ev: Event): void {
    ev.stopPropagation();
    if (!this.multiple || this.disabled) return;
    const arr = (this.value as any[]).filter(v => !this.same(v, val));
    this.value = arr;
    this.onChange(arr);
    this.selectionChange.emit(arr);
  }

  clear(ev: Event): void {
    ev.stopPropagation();
    if (this.disabled) return;
    this.value = this.multiple ? [] : null;
    this.onChange(this.value);
    this.selectionChange.emit(this.value);
  }

  isSelected(opt: AppSelectOption): boolean {
    if (this.multiple) return (this.value as any[]).some(v => this.same(v, opt.value));
    return this.same(this.value, opt.value);
  }

  same(a: any, b: any): boolean { return a === b || (a != null && b != null && String(a) === String(b) && typeof a !== 'object'); }

  trackByValue(_: number, o: AppSelectOption): any { return o.value; }

  @HostListener('document:click', ['$event'])
  onDocClick(ev: MouseEvent): void {
    if (this.open && !this.el.nativeElement.contains(ev.target as Node)) this.close();
  }

  @HostListener('keydown', ['$event'])
  onKeydown(ev: KeyboardEvent): void {
    if (this.disabled) return;
    if (!this.open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(ev.key)) { ev.preventDefault(); this.openPanel(); }
      return;
    }
    const items = this.filtered.filter(o => !o.disabled);
    if (ev.key === 'Escape') { ev.preventDefault(); this.close(); }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); this.activeIndex = Math.min(this.activeIndex + 1, items.length - 1); this.scrollActive(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); this.activeIndex = Math.max(this.activeIndex - 1, 0); this.scrollActive(); }
    else if (ev.key === 'Enter') {
      ev.preventDefault();
      const opt = items[this.activeIndex] || items[0];
      if (opt) this.selectOption(opt);
    }
    else if (ev.key === 'Tab') { this.close(); }
  }

  scrollActive(): void {
    setTimeout(() => {
      const el = this.el.nativeElement.querySelector('.as-option.is-active');
      el?.scrollIntoView({ block: 'nearest' });
    });
  }

  onSearchInput(ev: Event): void {
    this.search = (ev.target as HTMLInputElement).value;
    this.activeIndex = 0;
  }

  selectAll(ev: Event): void {
    ev.stopPropagation();
    this.value = this.filtered.filter(o => !o.disabled).map(o => o.value);
    this.onChange(this.value);
    this.selectionChange.emit(this.value);
  }

  clearAll(ev: Event): void {
    ev.stopPropagation();
    this.value = [];
    this.onChange(this.value);
    this.selectionChange.emit(this.value);
  }
}
