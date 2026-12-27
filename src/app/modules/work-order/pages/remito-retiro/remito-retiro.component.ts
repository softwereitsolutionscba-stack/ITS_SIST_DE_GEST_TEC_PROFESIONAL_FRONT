import { AvisosService } from '../../../../core/ui/avisos.service';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../../../core/services/auth.service';
import { LogoEmpresaService } from '../../../../core/services/logo-empresa.service';
import { APP_ENCABEZADO_DOCUMENTO, APP_FIRMA_DOCUMENTO } from '../../../../core/version';
import { UserRole } from '../../../usuarios/usuario.model';
import { WorkOrder, WorkOrderService } from '../../work-order.service';
import { diasEntre, formatearFechaDocumento, hoyISO } from '../../../../core/utils/fechas.utils';
import { formatearImporte } from '../../../../core/utils/importes.utils';
import { dividirNombreCompleto, nombresDePila } from '../../../../core/utils/nombres.utils';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { canvasBlancoYNegro } from '../../../../core/utils/pdf.utils';

const DATOS_TERCERO = [
  'retiradoPor',
  'retiradoApellido',
  'retiradoDni',
  'retiradoTelefono'
] as const;

/** Remito de retiro: registra quién retira y permite actualizar la cotización vencida. */
@Component({
  selector: 'app-remito-retiro',
  standalone: false,
  templateUrl: './remito-retiro.component.html',
  styleUrls: ['./remito-retiro.component.scss']
})
export class RemitoRetiroComponent implements OnInit {
  private readonly avisos = inject(AvisosService);

  public readonly encabezadoDocumento = APP_ENCABEZADO_DOCUMENTO;
  public readonly firmaDocumento = APP_FIRMA_DOCUMENTO;

  orden: WorkOrder | undefined;
  form!: FormGroup;

  get f() { return this.form.controls; }
  userRole: UserRole = 'Administrador';
  generandoPdf = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: WorkOrderService,
    private authService: AuthService,
    private logoService: LogoEmpresaService,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.userRole = this.authService.getCurrentUserRole();
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.orden = this.service.getById(id);
    if (!this.orden) {
      this.router.navigate(['/ordenes']);
      return;
    }

    this.form = this.fb.group({
      retiraCliente: [this.orden.retiraCliente ?? true],
      retiradoPor: [this.orden.retiradoPor ?? ''],
      retiradoApellido: [this.orden.retiradoApellido ?? ''],
      retiradoDni: [this.orden.retiradoDni ?? ''],
      retiradoTelefono: [this.orden.retiradoTelefono ?? ''],
      retiradoRelacion: [this.orden.retiradoRelacion ?? ''],
      fechaRetiro: [this.orden.fechaRetiro || hoyISO()],
      garantia: [this.orden.garantia ?? '', Validators.required],
      cotizacion: [this.orden.costoEstimado ?? null],
      cotizacionObservaciones: [this.orden.cotizacionObservaciones ?? '']
    });
    this.sincronizarValidadoresTercero();
  }

  get nombreCliente(): string {
    return nombresDePila(this.orden?.nombre, this.orden?.apellido);
  }

  get apellidoCliente(): string {
    const separado = dividirNombreCompleto(this.orden?.nombre);
    return this.orden?.apellido || separado.apellido;
  }

  get nombreQuienRetira(): string {
    if (this.form?.get('retiraCliente')?.value !== false) {
      return [this.nombreCliente, this.apellidoCliente].filter(Boolean).join(' ');
    }
    return [
      String(this.form.get('retiradoPor')?.value ?? ''),
      String(this.form.get('retiradoApellido')?.value ?? '')
    ].filter(Boolean).join(' ');
  }

  get retiraTercero(): boolean {
    return this.form?.get('retiraCliente')?.value === false;
  }

  get logoEmpresaUrl(): string | null {
    return this.logoService.getDataUrl();
  }

  get fechaRetiroTexto(): string {
    return formatearFechaDocumento(
      this.orden?.fechaRetiro || this.orden?.fechaEntrega || this.orden?.fecha
    );
  }

  get fechaEstimadaTexto(): string {
    return formatearFechaDocumento(this.orden?.fechaEntrega);
  }

  get diasRetiro(): number {
    return diasEntre(
      this.orden?.fechaEntrega,
      this.orden?.fechaRetiro || hoyISO()
    );
  }

  get periodoSuperado(): boolean {
    return this.diasRetiro > 30;
  }

  get puedeEditar(): boolean {
    return this.userRole !== 'Recepcionista';
  }

  get puedeActualizarCotizacion(): boolean {
    return this.orden?.estado === 'Entregada' &&
      this.puedeEditar &&
      (this.periodoSuperado || !!this.orden.cotizacionActualizadaEn);
  }

  onRetiraClienteChange(): void {
    this.sincronizarValidadoresTercero();
  }

  async registrarRetiro(): Promise<void> {
    if (!this.orden || this.orden.estado !== 'Lista para entregar' || !this.puedeEditar) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.mostrarMensaje('error', 'Completá la garantía y los datos de quien retira.');
      return;
    }

    const fechaRetiro = String(this.form.get('fechaRetiro')?.value || hoyISO());
    const fechaHora = new Date().toISOString();
    const datos: Partial<WorkOrder> = {
      ...this.datosRetiro(),
      estado: 'Entregada',
      fechaRetiro,
      fechaEntrega: this.orden.fechaEntrega || fechaRetiro,
      historial: [
        ...(this.orden.historial ?? []),
        {
          fecha: fechaHora,
          usuario: this.authService.getCurrentUser() || '',
          de: 'Lista para entregar',
          a: 'Entregada'
        }
      ]
    };

    this.orden = await this.service.update(this.orden.id, datos);
    this.mostrarMensaje('success', `Retiro registrado. Ya podés imprimir el remito de la orden #${this.orden.nro}.`);
  }

  async guardarDatosRetiro(): Promise<void> {
    if (!this.orden || !this.puedeEditar || this.form.invalid) {
      this.form.markAllAsTouched();
      this.mostrarMensaje('error', 'Completá la garantía y los datos de quien retira.');
      return;
    }
    this.orden = await this.service.update(this.orden.id, this.datosRetiro());
    this.mostrarMensaje('success', 'Datos del retiro actualizados.');
  }

  async guardarCotizacion(): Promise<void> {
    if (!this.orden || !this.puedeActualizarCotizacion) return;
    const importe = Number(this.form.get('cotizacion')?.value);
    if (!Number.isFinite(importe) || importe < 0) {
      this.mostrarMensaje('error', 'Ingresá un importe válido para la cotización.');
      return;
    }

    const fecha = new Date().toISOString();
    const observaciones = String(this.form.get('cotizacionObservaciones')?.value ?? '').trim();
    const detalle = `Cotización actualizada el ${formatearFechaDocumento(fecha)}: ${formatearImporte(importe)}` +
      (observaciones ? `. ${observaciones}` : '');
    const observacionesFinales = [this.orden.observacionesFinales, detalle]
      .filter(Boolean)
      .join('\n');

    this.orden = await this.service.update(this.orden.id, {
      costoEstimado: importe,
      costoFinal: importe,
      cotizacionActualizadaEn: fecha,
      cotizacionObservaciones: observaciones || undefined,
      observacionesFinales,
      historial: [
        ...(this.orden.historial ?? []),
        {
          fecha,
          usuario: this.authService.getCurrentUser() || '',
          de: null,
          a: 'Cotización actualizada'
        }
      ]
    });
    this.mostrarMensaje('success', 'Cotización actualizada y registrada en el historial.');
  }

  imprimir(): void {
    window.print();
  }

  async descargarPDF(): Promise<void> {
    if (!this.orden || this.orden.estado !== 'Entregada' || this.generandoPdf) return;
    this.generandoPdf = true;
    try {
      const elemento = document.querySelector('.remito-a4') as HTMLElement;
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

      pdf.save(`RemitoRetiro-${this.orden.nro}-${this.orden.nombre.replace(/\s+/g, '_')}.pdf`);
    } finally {
      this.generandoPdf = false;
    }
  }

  volver(): void {
    this.router.navigate(['/ordenes']);
  }

  irAOrden(): void {
    if (this.orden) this.router.navigate(['/ordenes', this.orden.id, 'editar']);
  }

  formatearImporte(valor: number | string | null | undefined): string {
    return formatearImporte(valor);
  }

  private datosRetiro(): Partial<WorkOrder> {
    const retiraCliente = !!this.form.get('retiraCliente')?.value;
    return {
      retiraCliente,
      fechaRetiro: String(this.form.get('fechaRetiro')?.value || hoyISO()),
      retiradoPor: retiraCliente ? undefined : String(this.form.get('retiradoPor')?.value ?? '').trim() || undefined,
      retiradoApellido: retiraCliente ? undefined : String(this.form.get('retiradoApellido')?.value ?? '').trim() || undefined,
      retiradoDni: retiraCliente ? undefined : String(this.form.get('retiradoDni')?.value ?? '').trim() || undefined,
      retiradoTelefono: retiraCliente ? undefined : String(this.form.get('retiradoTelefono')?.value ?? '').trim() || undefined,
      retiradoRelacion: retiraCliente ? undefined : String(this.form.get('retiradoRelacion')?.value ?? '').trim() || undefined,
      garantia: String(this.form.get('garantia')?.value ?? '').trim() || undefined
    };
  }

  private sincronizarValidadoresTercero(): void {
    if (!this.form) return;
    const requerido = !this.form.get('retiraCliente')?.value;
    DATOS_TERCERO.forEach(nombre => {
      const control = this.form.get(nombre);
      if (!control) return;
      if (requerido) control.setValidators([Validators.required]);
      else control.clearValidators();
      control.updateValueAndValidity({ emitEvent: false });
    });
  }

  private mostrarMensaje(tipo: 'success' | 'error', texto: string): void {
    this.avisos.mostrar(tipo, texto);
  }
}
