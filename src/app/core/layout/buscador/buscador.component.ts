import { ChangeDetectionStrategy, Component, computed, ElementRef, HostListener, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { ClientesYEmpresasService } from '../../../modules/clientes-y-empresas/clientes.service';
import { PresupuestosService } from '../../../modules/presupuestos/presupuestos.service';
import { WorkOrderService } from '../../../modules/work-order/work-order.service';
import { AlmacenApi } from '../../datos/almacen-api.service';
import { AuthService } from '../../services/auth.service';

interface Resultado {
  titulo: string;
  detalle: string;
  ruta: unknown[];
  parametros?: Record<string, number>;
}

interface Registro extends Resultado {
  texto: string;
  /** Solo números, para encontrar un teléfono escrito con o sin guiones. */
  digitos: string;
  nro?: number;
}

interface Grupo<T> {
  nombre: string;
  icono: string;
  items: T[];
}

const MAXIMO_POR_GRUPO = 5;

const normalizar = (valor: unknown) => String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const soloDigitos = (valor: unknown) => String(valor ?? '').replace(/\D/g, '');
const unir = (...partes: unknown[]) => partes.filter(Boolean).join(' · ');
const nombreCompleto = (nombre: string, apellido?: string) =>
  apellido && !normalizar(nombre).includes(normalizar(apellido)) ? `${nombre} ${apellido}` : nombre;

/** Busca clientes, órdenes y presupuestos desde cualquier pantalla, según los permisos del usuario. */
@Component({
  selector: 'app-buscador',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './buscador.component.html',
  styleUrls: ['./buscador.component.scss']
})
export class BuscadorComponent {
  private readonly clientes = inject(ClientesYEmpresasService);
  private readonly ordenes = inject(WorkOrderService);
  private readonly presupuestos = inject(PresupuestosService);
  private readonly auth = inject(AuthService);
  private readonly almacen = inject(AlmacenApi);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly consulta = signal('');
  readonly abierto = signal(false);
  readonly activo = signal(0);
  private readonly registros = signal<Grupo<Registro>[]>([]);

  readonly hayConsulta = computed(() => this.consulta().replace('#', '').trim().length > 0);

  readonly grupos = computed<Grupo<Registro & { indice: number }>[]>(() => {
    if (!this.hayConsulta()) return [];
    const texto = this.consulta().replace('#', '').trim();
    const palabras = normalizar(texto).split(/\s+/);
    const esNumero = /^[\d\s()+-]+$/.test(texto);
    const digitos = soloDigitos(texto);
    let indice = 0;
    return this.registros().map(grupo => {
      const encontrados = grupo.items.filter(r => esNumero
        ? r.nro === Number(digitos) || (digitos.length >= 3 && r.digitos.includes(digitos))
        : palabras.every(p => r.texto.includes(p)));
      // El número exacto va primero.
      if (esNumero) encontrados.sort((a, b) => Number(b.nro === Number(digitos)) - Number(a.nro === Number(digitos)));
      return { ...grupo, items: encontrados.slice(0, MAXIMO_POR_GRUPO).map(r => ({ ...r, indice: indice++ })) };
    }).filter(grupo => grupo.items.length > 0);
  });

  private readonly resultados = computed(() => this.grupos().flatMap(grupo => grupo.items));

  async abrir(): Promise<void> {
    this.abierto.set(true);
    this.leerDatos();
    try {
      await this.almacen.asegurarDatos();
      this.leerDatos();
    } catch {
      // Sin conexión se sigue buscando en los últimos datos recibidos.
    }
  }

  escribir(texto: string): void {
    this.consulta.set(texto);
    this.activo.set(0);
    // Después de elegir un resultado el campo sigue enfocado: al escribir de nuevo se releen los datos.
    if (!this.abierto()) void this.abrir();
  }

  cerrar(): void {
    this.abierto.set(false);
  }

  onTecla(evento: KeyboardEvent): void {
    const total = this.resultados().length;
    if (evento.key === 'Escape') this.cerrar();
    else if (evento.key === 'ArrowDown' && total) this.activo.update(i => (i + 1) % total);
    else if (evento.key === 'ArrowUp' && total) this.activo.update(i => (i - 1 + total) % total);
    else if (evento.key === 'Enter' && this.abierto() && total) this.elegir(this.resultados()[this.activo()]);
    else return;
    evento.preventDefault();
  }

  elegir(resultado: Resultado): void {
    this.cerrar();
    this.consulta.set('');
    (document.activeElement as HTMLElement | null)?.blur();
    this.router.navigate(resultado.ruta, { queryParams: resultado.parametros });
  }

  @HostListener('document:click', ['$event'])
  onClicAfuera(evento: MouseEvent): void {
    if (!this.host.nativeElement.contains(evento.target as Node)) this.cerrar();
  }

  private leerDatos(): void {
    const grupos: Grupo<Registro>[] = [];
    if (this.auth.tienePermiso('clientes-y-empresas')) {
      grupos.push({
        nombre: 'Clientes', icono: 'person',
        items: this.clientes.getAll().map(c => ({
          titulo: nombreCompleto(c.nombre, c.apellido),
          detalle: unir(c.telefono, c.razonSocial),
          texto: normalizar([c.nombre, c.apellido, c.razonSocial, c.contacto, c.email].join(' ')),
          digitos: `${soloDigitos(c.telefono)} ${soloDigitos(c.cuit)}`,
          ruta: ['/clientes-y-empresas'], parametros: { ver: c.id }
        }))
      });
    }
    if (this.auth.tienePermiso('ordenes')) {
      grupos.push({
        nombre: 'Órdenes', icono: 'assignment',
        items: this.ordenes.getAll().sort((a, b) => b.nro - a.nro).map(o => ({
          nro: o.nro,
          titulo: `Orden #${o.nro} · ${nombreCompleto(o.nombre, o.apellido)}`,
          detalle: unir([o.tipoEquipo, o.marca, o.modelo].filter(Boolean).join(' '), o.estado),
          texto: normalizar([o.nombre, o.apellido, o.tipoEquipo, o.marca, o.modelo].join(' ')),
          digitos: `${soloDigitos(o.telefono)} ${soloDigitos(o.dni)}`,
          ruta: ['/ordenes', o.id, 'editar']
        }))
      });
    }
    if (this.auth.tienePermiso('presupuestos')) {
      grupos.push({
        nombre: 'Presupuestos', icono: 'request_quote',
        items: this.presupuestos.getAll().sort((a, b) => b.nro - a.nro).map(p => ({
          nro: p.nro,
          titulo: `Presupuesto #${p.nro} · ${nombreCompleto(p.nombre, p.apellido)}`,
          detalle: unir(p.tipo, p.estado),
          texto: normalizar([p.nombre, p.apellido, p.detalle].join(' ')),
          digitos: `${soloDigitos(p.telefono)} ${soloDigitos(p.dni)}`,
          ruta: ['/presupuestos', p.id, 'editar']
        }))
      });
    }
    this.registros.set(grupos);
  }
}
