import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

import { formatearImporte as formatearImportes } from '../../../../core/utils/importes.utils';
import { canvasBlancoYNegro } from '../../../../core/utils/pdf.utils';
import { dividirNombreCompleto, nombresDePila } from '../../../../core/utils/nombres.utils';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { LogoEmpresaService } from '../../../../core/services/logo-empresa.service';
import { APP_ENCABEZADO_DOCUMENTO, APP_FIRMA_PRESUPUESTO } from '../../../../core/version';
import { Presupuesto, PresupuestoItem } from '../../presupuesto.model';
import { PresupuestosService } from '../../presupuestos.service';

@Component({
  standalone: false,
  selector: 'app-presupuesto-print',
  templateUrl: './presupuesto-print.component.html',
  styleUrls: ['./presupuesto-print.component.scss']
})
export class PresupuestoPrintComponent implements OnInit {
  public readonly encabezadoDocumento = APP_ENCABEZADO_DOCUMENTO;
  public readonly firmaPresupuesto = APP_FIRMA_PRESUPUESTO;

  presupuesto: Presupuesto | undefined;
  generandoPdf = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: PresupuestosService,
    private logoService: LogoEmpresaService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.presupuesto = this.service.getById(id);
    if (!this.presupuesto) { this.router.navigate(['/presupuestos']); return; }

    if (this.route.snapshot.queryParamMap.get('pdf') === '1') {
      setTimeout(() => this.descargarPDF(), 300);
    }
  }

  /** Logo de la empresa contratante, usado en el comprobante del presupuesto. */
  get logoEmpresaUrl(): string | null {
    return this.logoService.getDataUrl();
  }

  /** En el comprobante, la opción "Otro" se identifica como Presupuesto general. */
  get tituloTipo(): string {
    const p = this.presupuesto;
    if (!p) return '';
    if (p.presupuestoGeneral || p.tipo === 'Otro') return 'GENERAL';
    if (p.tipo === 'Venta de equipo nuevo') return 'EQUIPO NUEVO';
    return 'REPARACIÓN';
  }

  get nombreCliente(): string {
    return nombresDePila(this.presupuesto?.nombre, this.presupuesto?.apellido);
  }

  get apellidoCliente(): string {
    return this.presupuesto?.apellido || dividirNombreCompleto(this.presupuesto?.nombre).apellido;
  }

  get valor(): string {
    const p = this.presupuesto;
    if (!p) return '';
    return p.sinCosto ? 'Sin costo' : `$ ${formatearImportes(p.costo)}`;
  }

  get items(): PresupuestoItem[] {
    return this.presupuesto?.items ?? [];
  }

  get tieneItems(): boolean {
    return this.items.length > 0;
  }

  get subtotalItems(): number {
    return this.items.reduce((total, item) => {
      const valor = Number(item?.precio);
      return total + (Number.isFinite(valor) && valor > 0 ? valor : 0);
    }, 0);
  }

  get politicaTexto(): string {
    const politica = this.presupuesto?.politica;
    if (politica === 'noCobrar' || this.presupuesto?.sinCosto) return 'No se cobra el presupuesto';
    return 'El valor del presupuesto se descuenta en caso de aceptar la reparación';
  }

  formatearImporte(valor: number | null | undefined): string {
    return formatearImportes(valor);
  }

  async imprimir(): Promise<void> {
    if (this.presupuesto) await this.service.registrarEvento(this.presupuesto.id, 'Impreso');
    window.print();
  }

  async compartirWhatsApp(): Promise<void> {
    if (!this.presupuesto) return;
    const nombre = this.nombreCliente || 'cliente';
    const base = `${window.location.protocol}//${window.location.host}`;
    const link = `${base}/presupuestos/${this.presupuesto.id}/imprimir`;
    const mensaje = `Hola ${nombre}, te compartimos el presupuesto #${this.presupuesto.nro} por ${this.presupuesto.dias} días. ` +
      `Podés verlo en: ${link}`;
    await this.service.registrarEvento(this.presupuesto.id, 'Enviado por WhatsApp');
    window.open(linkWhatsApp(this.presupuesto.telefono, mensaje), '_blank');
  }

  async descargarPDF(): Promise<void> {
    if (!this.presupuesto || this.generandoPdf) return;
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

      pdf.save(`Presupuesto-${this.presupuesto.nro}-${this.presupuesto.nombre.replace(/\s+/g, '_')}.pdf`);
      await this.service.registrarEvento(this.presupuesto.id, 'PDF descargado');
    } finally {
      this.generandoPdf = false;
    }
  }

  volver(): void {
    this.router.navigate(['/presupuestos']);
  }
}
