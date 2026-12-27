import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WorkOrder } from '../../../../modules/work-order/work-order.service';
import { ApiService, ErrorApi, mensajeDeError } from '../../../../core/datos/api.service';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';
import { calcularSaldo, formatearImporte as formatearImportes } from '../../../../core/utils/importes.utils';
import { linkWhatsApp, TELEFONO_SOPORTE_DESARROLLADOR } from '../../../../core/utils/whatsapp.utils';
import { APP_GESTION_TECNICA } from '../../../../core/version';

/** Datos de la orden que el servidor muestra al público. */
type OrdenSeguimiento = Omit<WorkOrder, 'id' | 'telefono' | 'apellido'>;

interface EstadoInfo {
  label: string;
  icon: string;
  color: string;
  bg: string;
}

const PASOS: { etiqueta: string; estados: string[] }[] = [
  { etiqueta: 'Ingresada', estados: ['Ingresada'] },
  { etiqueta: 'Presupuestada', estados: ['Presupuestada'] },
  { etiqueta: 'Aceptada', estados: ['Aceptada'] },
  { etiqueta: 'En reparación', estados: ['En Reparación Interna', 'En Reparación Externa'] },
  { etiqueta: 'Lista para retirar', estados: ['Lista para entregar'] },
  { etiqueta: 'Entregada', estados: ['Entregada'] }
];

const ESTADO_INFO: Record<string, EstadoInfo> = {
  'Ingresada':             { label: 'Ingresada',              icon: 'inbox',         color: '#0ea5e9', bg: '#e0f2fe' },
  'Presupuestada':         { label: 'Presupuestada',          icon: 'request_quote', color: '#8b5cf6', bg: '#ede9fe' },
  'Aceptada':              { label: 'Aceptada',               icon: 'thumb_up',      color: '#f59e0b', bg: '#fef3c7' },
  'En Reparación Interna': { label: 'En Reparación',         icon: 'build',         color: '#f97316', bg: '#ffedd5' },
  'En Reparación Externa': { label: 'En Reparación Externa', icon: 'handyman',      color: '#ef4444', bg: '#fee2e2' },
  'Lista para entregar':                 { label: 'Lista para retirar',    icon: 'check_circle',  color: '#10b981', bg: '#d1fae5' },
  'Entregada':             { label: 'Entregada',             icon: 'inventory_2',   color: '#64748b', bg: '#f1f5f9' },
  'Sin Reparación':        { label: 'Sin Reparación',        icon: 'cancel',        color: '#ef4444', bg: '#fee2e2' },
  'Cancelada':             { label: 'Cancelada',             icon: 'block',         color: '#94a3b8', bg: '#f1f5f9' },
  'Abandonado':            { label: 'Equipo no retirado',    icon: 'report',        color: '#7c2d12', bg: '#f7f0ed' },
};

@Component({
  standalone: true,
  imports: [CommonModule, FechaPipe, FormsModule],
  selector: 'app-seguimiento',
  templateUrl: './seguimiento.component.html',
  styleUrls: ['./seguimiento.component.scss']
})
export class SeguimientoComponent implements OnInit {
  public readonly gestionTecnica = APP_GESTION_TECNICA;

  private id = 0;
  consultando = false;
  ordenVisible: OrdenSeguimiento | undefined;
  estadoInfo: EstadoInfo | undefined;

  notFound = false;
  validado = false;
  errorValidacion = '';
  nroIngresado = '';
  porQr = false;
  modoManual = false;
  pasos = PASOS;

  constructor(
    private route: ActivatedRoute,
    private api: ApiService
  ) {}

  formatearImporte(valor: number | string | null | undefined): string {
    return formatearImportes(valor);
  }

  ngOnInit(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(this.id) || this.id <= 0) {
      this.notFound = true;
      return;
    }
    // El QR llega con el id, pero el cliente confirma el número antes de ver los datos.
    this.porQr = true;
    this.modoManual = true;
  }

  async validar(): Promise<void> {
    const nro = Number(String(this.nroIngresado).trim());
    if (this.consultando || !Number.isInteger(nro) || nro <= 0) return;
    this.consultando = true;
    this.errorValidacion = '';
    try {
      this.mostrarOrden(await this.api.get<OrdenSeguimiento>(`/seguimiento/${this.id}?nro=${nro}`));
    } catch (error) {
      this.errorValidacion = error instanceof ErrorApi && error.estado === 404
        ? 'Ese número no coincide. Revisá el comprobante y probá de nuevo.'
        : mensajeDeError(error, 'No se pudo consultar la orden.');
    } finally {
      this.consultando = false;
    }
  }

  onNroChange(valor: string): void {
    this.nroIngresado = valor;
    this.errorValidacion = '';
  }

  private mostrarOrden(orden: OrdenSeguimiento): void {
    this.ordenVisible = orden;
    this.estadoInfo = ESTADO_INFO[orden.estado] ?? {
      label: orden.estado,
      icon: 'fact_check',
      color: '#64748b',
      bg: '#f1f5f9'
    };
    this.validado = true;
    this.modoManual = false;
  }

  abrirManual(): void {
    this.notFound = false;
    this.modoManual = true;
    this.validado = false;
    this.errorValidacion = '';
  }

  abrirWhatsApp(): void {
    if (!this.ordenVisible) return;
    const mensaje = `Hola, necesito consultar sobre mi orden #${this.ordenVisible.nro}.`;
    window.open(linkWhatsApp(TELEFONO_SOPORTE_DESARROLLADOR, mensaje), '_blank');
  }

  get pasoActual(): number {
    const estado = this.ordenVisible?.estado;
    return PASOS.findIndex(paso => paso.estados.includes(estado ?? ''));
  }

  get nombreCliente(): string {
    return this.ordenVisible?.nombre?.trim().split(/\s+/)[0] ?? '';
  }

  get mostrarPresupuesto(): boolean {
    if (!this.ordenVisible) return false;
    if (['Cancelada', 'Sin Reparación', 'Abandonado'].includes(this.ordenVisible.estado)) return false;
    if (this.ordenVisible.estado === 'Ingresada') return this.ordenVisible.costoEstimado != null;
    return true;
  }

  get esPresupuesto(): boolean {
    return this.ordenVisible?.soloPresupuesto ?? true;
  }

  get saldoPagarDirecto(): number {
    return calcularSaldo(this.ordenVisible?.costoEstimado, this.ordenVisible?.sena);
  }

  /** El presupuesto se cobra y su valor se descuenta al aceptar la reparación. */
  get cobraPresupuesto(): boolean {
    const orden = this.ordenVisible;
    if (!orden) return false;
    if (orden.politicaPresupuesto === 'noCobrar' || orden.sinCostoPresupuesto) return false;
    return this.esPresupuesto || orden.politicaPresupuesto === 'cobrar';
  }

  /** “No se cobra presupuesto” solo cuando hay un presupuesto o se definió así el cobro. */
  get mostrarValorPresupuesto(): boolean {
    return this.esPresupuesto || this.cobraPresupuesto;
  }

  get valorPresupuestoTexto(): string {
    const valor = Number(this.ordenVisible?.costoEstimado ?? 0);
    if (this.cobraPresupuesto && valor > 0) {
      return `$ ${formatearImportes(valor)} (se descuenta al aceptar la reparación)`;
    }
    return 'No se cobra presupuesto';
  }

  /** Total de la reparación, visible cuando el presupuesto no se cobra. */
  get mostrarTotalReparacion(): boolean {
    return !this.cobraPresupuesto && Number(this.ordenVisible?.costoEstimado ?? 0) > 0;
  }

  get mostrarEntrega(): boolean {
    return this.ordenVisible?.estado === 'Lista para entregar' || this.ordenVisible?.estado === 'Entregada';
  }
}
