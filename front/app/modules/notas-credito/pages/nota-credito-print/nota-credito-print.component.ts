import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { canvasBlancoYNegro } from '../../../../core/utils/pdf.utils';

import { formatearImporte as formatearImportes } from '../../../../core/utils/importes.utils';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { LogoEmpresaService } from '../../../../core/services/logo-empresa.service';
import {
  APP_EMPRESA,
  APP_ENCABEZADO_DOCUMENTO,
  APP_TELEFONO_CONTACTO
} from '../../../../core/version';
import { NotaCredito } from '../../nota-credito.model';
import { NotasCreditoService } from '../../notas-credito.service';
import { ConfiguracionNotaCreditoService } from '../../configuracion-nota-credito.service';
import { FirmaDigital, FirmaDigitalService } from '../../../../core/services/firma-digital.service';

@Component({
  standalone: false,
  selector: 'app-nota-credito-print',
  templateUrl: './nota-credito-print.component.html',
  styleUrls: [
    './nota-credito-print.component.scss',
    '../../../presupuestos/pages/presupuesto-print/presupuesto-print.component.scss'
  ]
})
export class NotaCreditoPrintComponent implements OnInit {
  public readonly encabezadoDocumento = APP_ENCABEZADO_DOCUMENTO;
  public readonly empresa = APP_EMPRESA;
  public readonly telefonoContacto = APP_TELEFONO_CONTACTO;

  nota: NotaCredito | undefined;
  generandoPdf = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: NotasCreditoService,
    private logoService: LogoEmpresaService,
    private configuracion: ConfiguracionNotaCreditoService,
    private firmaService: FirmaDigitalService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.nota = this.service.getById(id);
    if (!this.nota) { this.router.navigate(['/notas-credito']); return; }

    if (this.route.snapshot.queryParamMap.get('pdf') === '1') {
      setTimeout(() => this.descargarPDF(), 300);
    }
  }

  get logoEmpresaUrl(): string | null {
    return this.logoService.getDataUrl();
  }

  get fechaBonita(): string {
    const fecha = this.nota?.fecha ?? '';
    if (!fecha) return '—';
    const partes = fecha.slice(0, 10).split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
  }

  get monto(): string {
    return this.nota?.monto != null ? `$ ${formatearImportes(this.nota.monto)}` : '—';
  }

  /** Quién emitió la nota de crédito. */
  get emitidoPor(): string {
    return this.nota?.emitidoPorNombre?.trim() || 'Sistema';
  }

  /** Validez de la nota de crédito en días; se configura en Configuración. */
  get validezDias(): number {
    return this.configuracion.getValidezDias();
  }

  /** Firma electrónica del emisor, si la tiene guardada. */
  get firmaEmisor(): FirmaDigital | null {
    return this.firmaService.firmar(this.emitidoPor, 'Nota de crédito emitida por', this.emitidoPor);
  }

  get firmaFecha(): string {
    return this.firmaService.fechaBonita(this.firmaEmisor?.fecha);
  }

  imprimir(): void {
    window.print();
  }

  compartirWhatsApp(): void {
    if (!this.nota) return;
    const nombre = this.nota.nombre || 'cliente';
    const base = `${window.location.protocol}//${window.location.host}`;
    const link = `${base}/notas-credito/${this.nota.id}/imprimir`;
    const monto = this.nota.monto != null ? ` por $ ${formatearImportes(this.nota.monto)}` : '';
    const mensaje = `Hola ${nombre}, te compartimos la nota de crédito #${this.nota.nro}${monto}. ` +
      `Detalle: ${this.nota.detalle}. Podés verla en: ${link}`;
    window.open(linkWhatsApp(this.nota.telefono, mensaje), '_blank');
  }

  async descargarPDF(): Promise<void> {
    if (!this.nota || this.generandoPdf) return;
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

      pdf.save(`Nota-Credito-${this.nota.nro}-${this.nota.nombre.replace(/\s+/g, '_')}.pdf`);
    } finally {
      this.generandoPdf = false;
    }
  }

  volver(): void {
    this.router.navigate(['/notas-credito']);
  }
}
