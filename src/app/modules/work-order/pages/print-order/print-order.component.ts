import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { calcularSaldo, formatearImporte as formatearImportes } from '../../../../core/utils/importes.utils';
import { dividirNombreCompleto, nombresDePila } from '../../../../core/utils/nombres.utils';
import { separarAccesorios } from '../../../../core/utils/accesorios.utils';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { controlesComprobados } from '../../lista-control';
import { totalPagado } from '../../pagos.utils';
import { LogoEmpresaService } from '../../../../core/services/logo-empresa.service';
import { ConfiguracionPresupuestoService } from '../../configuracion-presupuesto.service';
import { APP_ENCABEZADO_DOCUMENTO, APP_GESTION_TECNICA } from '../../../../core/version';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { canvasBlancoYNegro } from '../../../../core/utils/pdf.utils';

@Component({
  standalone: false,
  selector: 'app-print-order',
  templateUrl: './print-order.component.html',
  styleUrls: ['./print-order.component.scss']
})
export class PrintOrderComponent implements OnInit {
  public readonly encabezadoDocumento = APP_ENCABEZADO_DOCUMENTO;
  public readonly gestionTecnica = APP_GESTION_TECNICA;

  orden: WorkOrder | undefined;
  today = new Date();
  generandoPdf = false;
  esVistaPrevia = false;
  guardadoRecientemente = false;
  compacto = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: WorkOrderService,
    private logoService: LogoEmpresaService,
    private configuracionPresupuestoService: ConfiguracionPresupuestoService
  ) {}

  seguimientoUrl = '';

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.orden = this.service.getById(id);
    if (!this.orden) { this.router.navigate(['/ordenes']); return; }

    const base = `${window.location.protocol}//${window.location.host}`;
    this.seguimientoUrl = `${base}/seguimiento/${this.orden.id}`;
    this.esVistaPrevia = this.route.snapshot.queryParamMap.get('preview') === '1';
    this.guardadoRecientemente = this.route.snapshot.queryParamMap.get('guardado') === '1';

    if (this.route.snapshot.queryParamMap.get('pdf') === '1') {
      setTimeout(() => this.descargarPDF(), 300);
    }
  }

  /** Qué funcionaba al recibir el equipo; solo lo que se comprobó. */
  get controles(): { texto: string; respuesta: string }[] {
    return controlesComprobados(this.orden?.listaControl);
  }

  /** Clave del equipo para la parte del cliente. El patrón va como secuencia de puntos (1 a 9). */
  get claveCliente(): string {
    if (!this.orden?.pin) return '';
    return this.tipoBloqueo === 'Patrón' ? `Patrón ${[...this.orden.pin].join(' - ')}` : `${this.tipoBloqueo} ${this.orden.pin}`;
  }

  get pagado(): number {
    return totalPagado(this.orden);
  }

  /** Logo de la empresa contratante: solo en presupuestos y copia cliente. */
  get logoEmpresaUrl(): string | null {
    return this.logoService.getDataUrl();
  }

  /** Legacy: una orden con texto de accesorios pero sin el check se considera habilitada. */
  get mostrarAccesorios(): boolean {
    return !!this.orden && (this.orden.accesoriosHabilitados ?? !!this.orden.accesorios?.trim());
  }

  /** Texto de la falla en una sola línea, sin saltos que desarmen el comprobante. */
  get fallaTexto(): string {
    return String(this.orden?.falla ?? '').replace(/\s+/g, ' ').trim();
  }

  /** Equipo completo en una sola línea legible. */
  get equipoTexto(): string {
    const tipo = String(this.orden?.tipoEquipo ?? '').trim();
    const marca = String(this.orden?.marca ?? '').trim();
    const modelo = String(this.orden?.modelo ?? '').trim();
    return [tipo, [marca, modelo].filter(Boolean).join(' ')].filter(Boolean).join(' — ');
  }

  /** Rótulo del cliente para identificar cada accesorio que deja. */
  get identificadorClienteRotulo(): string {
    const dni = String(this.orden?.dni ?? '').trim();
    if (dni) return dni;
    const id = this.orden?.clienteId;
    return id != null ? `#${id}` : 's/d';
  }

  /** Accesorios separados y rotulados con cliente y número de orden. */
  get accesoriosRotulados(): string[] {
    const nro = this.orden?.nro ?? '';
    return separarAccesorios(this.orden?.accesorios)
      .map(item => `${item} (CTE: ${this.identificadorClienteRotulo} / ORD:${nro})`);
  }

  /** Indica si el presupuesto tiene un valor que se cobra (y se descuenta al reparar). */
  get cobraPresupuesto(): boolean {
    if (!this.orden) return false;
    if (this.orden.politicaPresupuesto === 'noCobrar' || this.orden.sinCostoPresupuesto) return false;
    return this.esPresupuesto || this.orden.politicaPresupuesto === 'cobrar';
  }

  /** Monto del presupuesto que corresponde mostrar/descontar, si corresponde. */
  get valorPresupuestoMonto(): number | null {
    if (!this.cobraPresupuesto) return null;
    const valor = Number(this.orden?.costoEstimado ?? this.orden?.costoTotalCalculado ?? 0);
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  }

  /** Texto único y profesional para la parte del cliente. */
  get valorPresupuestoTexto(): string {
    const monto = this.valorPresupuestoMonto;
    if (monto == null) return 'NO SE COBRA PRESUPUESTO';
    return `$ ${this.formatearImporte(monto)} (el mismo se descuenta al consolidar la reparación)`;
  }

  /** Importe a descontar del costo final cuando la reparación ya está realizada. */
  get descuentoPresupuestoMonto(): number {
    return this.valorPresupuestoMonto ?? 0;
  }

  /** Aviso visible al completar la reparación. */
  get mostrarAvisoDescuentoPresupuesto(): boolean {
    return this.descuentoPresupuestoMonto > 0
      && (this.orden?.estado === 'Lista para entregar' || this.orden?.estado === 'Entregada');
  }

  /** Rótulo del importe principal en la copia técnica. */
  get etiquetaImportePresupuesto(): string {
    if (this.orden?.urgente) return 'COSTO TOTAL:';
    // Sin valor del presupuesto cobrado se informa el total de la reparación.
    if (this.valorPresupuestoMonto == null && this.totalFinal > 0) return 'TOTAL:';
    return 'VALOR DEL PRESUPUESTO:';
  }

  /** Importe o leyenda “no se cobra” según lo definido en la orden. */
  get importePresupuestoTexto(): string {
    // Tiene que coincidir con el rótulo y con la copia del cliente.
    const importe = this.orden?.urgente ? this.totalFinal : (this.valorPresupuestoMonto ?? this.totalFinal);
    if (importe > 0) return `$ ${this.formatearImporte(importe)}`;
    return 'NO SE COBRA PRESUPUESTO';
  }

  get nombreCliente(): string {
    return nombresDePila(this.orden?.nombre, this.orden?.apellido);
  }

  get apellidoCliente(): string {
    const separado = dividirNombreCompleto(this.orden?.nombre);
    return this.orden?.apellido || separado.apellido;
  }

  /** “Sin bloqueo” no se persiste, por eso se considera el valor por defecto. */
  get tipoBloqueo(): string {
    return this.orden?.tipoBloqueo ?? 'Sin bloqueo';
  }

  get mostrarSeguridad(): boolean {
    return ['Celular', 'PC', 'Notebook', 'Tablet'].includes(this.orden?.tipoEquipo ?? '');
  }

  get saldoFinal(): number {
    if (!this.orden) return 0;
    const saldo = calcularSaldo(this.orden.costoFinal, this.orden.sena);
    // Si la reparación se realizó, el presupuesto abonado se acredita en el saldo.
    const descuento = this.mostrarAvisoDescuentoPresupuesto ? this.descuentoPresupuestoMonto : 0;
    return Math.max(0, saldo - descuento - this.pagado);
  }

  /** Costo mínimo por equipo y modalidad, guardado en la orden o tomado desde Configuración. */
  get costoMinimoReparacion(): number {
    // Si en la orden se desmarcó el check, no se cobra ni se imprime.
    if (this.orden?.cobrarCostoMinimo === false) return 0;

    const guardado = Number(this.orden?.costoMinimoReparacion ?? 0);
    if (Number.isFinite(guardado) && guardado > 0) return guardado;

    const config = this.configuracionPresupuestoService.get();
    const equipo = String(this.orden?.tipoEquipo ?? '').trim();
    const presupuesto = this.esPresupuesto;
    const minimosPorEquipo = presupuesto
      ? config.costoMinimoPorEquipoPresupuesto
      : config.costoMinimoPorEquipo;
    const porEquipo = minimosPorEquipo?.[equipo] ?? 0;
    const minimoGeneral = presupuesto ? config.costoMinimoPresupuesto : config.costoMinimoReparacion;
    return porEquipo > 0 ? porEquipo : (minimoGeneral ?? 0);
  }

  /** Las órdenes antiguas sin el campo se consideran presupuesto. */
  get esPresupuesto(): boolean {
    return this.orden?.soloPresupuesto ?? true;
  }

  /** El modo compacto es exclusivo del presupuesto de Órdenes de Trabajo. */
  get aplicarCompacto(): boolean {
    return this.compacto && this.esPresupuesto;
  }

  get precioBase(): number {
    return Number(this.orden?.precioBase ?? this.orden?.costoEstimado ?? 0) || 0;
  }

  get recargoUrgencia(): number {
    return Number(this.orden?.recargoUrgencia ?? 0) || 0;
  }

  /** Total antes de la seña, para que «total − seña − pagos» dé el saldo impreso. */
  get totalFinal(): number {
    // El montoTotal y el saldo de la orden ya tienen la seña restada.
    const saldo = Number(this.orden?.saldoPagar);
    if (Number.isFinite(saldo) && saldo > 0) return saldo + (Number(this.orden?.sena) || 0);
    const montoTotal = Number(this.orden?.montoTotal);
    if (Number.isFinite(montoTotal) && montoTotal > 0) return montoTotal;
    const calculado = Number(this.orden?.costoTotalCalculado);
    if (Number.isFinite(calculado) && calculado > 0) return calculado;
    const guardado = Number(this.orden?.totalFinal);
    if (Number.isFinite(guardado)) return guardado;
    return Number(this.orden?.costoEstimado ?? this.precioBase ?? 0) + (this.orden?.urgente ? this.recargoUrgencia : 0);
  }

  get saldoPagarDirecto(): number {
    const saldoGuardado = Number(this.orden?.saldoPagar);
    if (Number.isFinite(saldoGuardado) && saldoGuardado > 0) return saldoGuardado;
    return calcularSaldo(this.totalFinal, this.orden?.sena);
  }

  /** Saldo a abonar si se acepta la reparación: ya incluye el descuento del presupuesto. */
  get saldoAbonarConDescuento(): number {
    return Math.max(0, this.saldoPagarDirecto - this.pagado);
  }

  formatearImporte(valor: number | string | null | undefined): string {
    return formatearImportes(valor);
  }

  imprimir(): void {
    window.print();
  }

  compartirWhatsApp(): void {
    if (!this.orden) return;
    const nombre = this.nombreCliente || 'cliente';
    const telefono = this.orden.telefono;
    const mensaje = `Hola ${nombre}, te compartimos la orden #${this.orden.nro}. ` +
      `Podés ver el seguimiento en: ${this.seguimientoUrl}`;
    window.open(linkWhatsApp(telefono, mensaje), '_blank');
  }

  async descargarPDF(): Promise<void> {
    if (!this.orden || this.generandoPdf) return;
    this.generandoPdf = true;
    try {
      const elemento = document.querySelector('.a4') as HTMLElement;
      if (!elemento) return;

      const canvas = await html2canvas(elemento, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const imgData = canvasBlancoYNegro(canvas).toDataURL('image/png');

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pageWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`Orden-${this.orden.nro}-${this.orden.nombre.replace(/\s+/g, '_')}.pdf`);
    } finally {
      this.generandoPdf = false;
    }
  }

  volver(): void {
    this.router.navigate(['/ordenes', this.orden!.id, 'editar']);
  }
}
