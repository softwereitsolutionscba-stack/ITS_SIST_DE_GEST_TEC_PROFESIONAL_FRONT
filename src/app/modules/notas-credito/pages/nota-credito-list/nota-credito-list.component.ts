import { alHaberNovedades } from '../../../../core/services/novedades.service';
import { ConfirmacionService } from '../../../../core/ui/confirmacion.service';
import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';

import { formatearImporte } from '../../../../core/utils/importes.utils';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { fechaISO } from '../../../../core/utils/fechas.utils';
import { porId, Tabla } from '../../../../core/ui/tabla';
import { NotaCredito } from '../../nota-credito.model';
import { NotasCreditoService } from '../../notas-credito.service';

@Component({
  standalone: false,
  selector: 'app-nota-credito-list',
  templateUrl: './nota-credito-list.component.html',
  styleUrls: ['./nota-credito-list.component.scss']
})
export class NotaCreditoListComponent implements OnInit {
  private readonly confirmacion = inject(ConfirmacionService);

  notas: NotaCredito[] = [];
  busqueda = '';
  mensaje = '';

  constructor(
    private service: NotasCreditoService,
    private router: Router
  ) {
    alHaberNovedades(() => this.cargar());
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.notas = this.service.getAll().sort((a, b) => b.nro - a.nro);
  }

  private normalizar(texto: string): string {
    return (texto ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  readonly porId = porId;
  readonly tabla = new Tabla<NotaCredito>({
    nro: n => n.nro, fecha: n => fechaISO(n.fecha), cliente: n => n.nombre, monto: n => n.monto, detalle: n => n.detalle
  }, 'nro', true);

  get filas(): NotaCredito[] {
    return this.tabla.ver(this.filtradas, this.busqueda);
  }

  get filtradas(): NotaCredito[] {
    const texto = this.normalizar(this.busqueda.trim());
    if (!texto) return this.notas;
    return this.notas.filter(n => {
      const cliente = `${n.nombre ?? ''} ${n.apellido ?? ''}`;
      const contenido = this.normalizar([
        String(n.nro), `nota ${n.nro}`, `#${n.nro}`,
        cliente, n.dni ?? '', n.telefono ?? '', n.email ?? '', n.detalle ?? ''
      ].join(' '));
      return contenido.includes(texto);
    });
  }

  valor(n: NotaCredito): string {
    return n.monto != null ? `$ ${formatearImporte(n.monto)}` : '—';
  }

  fechaBonita(fecha: string): string {
    if (!fecha) return '—';
    const partes = fecha.slice(0, 10).split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
  }

  nueva(): void {
    this.router.navigate(['/notas-credito/nuevo']);
  }

  verImprimir(n: NotaCredito): void {
    this.router.navigate(['/notas-credito', n.id, 'imprimir']);
  }

  editar(n: NotaCredito): void {
    this.router.navigate(['/notas-credito', n.id, 'editar']);
  }

  compartirWhatsApp(n: NotaCredito): void {
    const nombre = n.nombre?.trim() || 'cliente';
    const base = `${window.location.protocol}//${window.location.host}`;
    const link = `${base}/notas-credito/${n.id}/imprimir`;
    const monto = n.monto != null ? ` por $ ${formatearImporte(n.monto)}` : '';
    const mensaje = `Hola ${nombre}, te compartimos la nota de crédito #${n.nro}${monto}. ` +
      `Detalle: ${n.detalle}. Podés verla en: ${link}`;
    window.open(linkWhatsApp(n.telefono, mensaje), '_blank');
  }

  async eliminar(n: NotaCredito): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar esta nota de crédito?', `Nota #${n.nro} · ${n.nombre}`)) return;
    await this.service.delete(n.id);
    this.cargar();
    this.mensaje = `Nota de crédito #${n.nro} eliminada.`;
  }
}
