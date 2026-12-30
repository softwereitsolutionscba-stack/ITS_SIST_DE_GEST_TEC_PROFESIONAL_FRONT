import { Component } from '@angular/core';
import { descargarPdfManual } from '../../utils/manual-pdf.util';

import {
  APP_MANUAL_SUBTITULO,
  APP_NOMBRE_VERSIONADO,
  APP_PIE,
  APP_VERSION
} from '../../version';

interface TocItem {
  id: string;
  label: string;
  sub?: { id: string; label: string }[];
}

@Component({
  standalone: false,
  selector: 'app-ayuda',
  templateUrl: './ayuda.component.html',
  styleUrls: ['./ayuda.component.scss']
})
export class AyudaComponent {

  public readonly appVersion = APP_VERSION;
  public readonly manualSubtitulo = APP_MANUAL_SUBTITULO;
  public readonly nombreVersionado = APP_NOMBRE_VERSIONADO;
  public readonly pieSistema = APP_PIE;

  activeSection = 'sec-intro';
  generandoPdf = false;

  toc: TocItem[] = [
    { id: 'sec-novedades',  label: 'Novedades' },
    { id: 'sec-intro',      label: '1. Introducción' },
    { id: 'sec-acceso',     label: '2. Acceso al sistema' },
    { id: 'sec-roles',      label: '3. Roles y permisos' },
    { id: 'sec-dashboard',  label: '4. Panel principal' },
    {
      id: 'sec-ordenes', label: '5. Órdenes de trabajo',
      sub: [
        { id: 'sec-ordenes-lista',    label: '5.1 Listado' },
        { id: 'sec-ordenes-crear',    label: '5.2 Crear una orden' },
        { id: 'sec-ordenes-editar',   label: '5.3 Editar una orden' },
        { id: 'sec-ordenes-estados',  label: '5.4 Flujo de estados' },
        { id: 'sec-ordenes-imprimir', label: '5.5 Imprimir y compartir' },
        { id: 'sec-ordenes-remito',    label: '5.6 Remito de retiro' },
        { id: 'sec-ordenes-historial','label': '5.7 Historial' },
      ]
    },
    { id: 'sec-seguimiento', label: '6. Seguimiento público' },
    { id: 'sec-clientes',   label: '7. Clientes' },
    { id: 'sec-tecnicos',   label: '8. Técnicos' },
    {
      id: 'sec-usuarios', label: '9. Usuarios',
      sub: [
        { id: 'sec-papelera', label: 'Papelera' },
        { id: 'sec-cambios',  label: 'Registro de cambios' }
      ]
    },
    {
      id: 'sec-presupuestos', label: '10. Presupuestos',
      sub: [
        { id: 'sec-presupuestos-nuevo',    label: '10.2 Crear un presupuesto' },
        { id: 'sec-presupuestos-orden',    label: '10.3 Convertir en orden' },
        { id: 'sec-presupuestos-enlace',   label: 'Respuesta del cliente' },
        { id: 'sec-presupuestos-imprimir', label: '10.4 Imprimir o descargar' }
      ]
    },
    {
      id: 'sec-configuracion', label: '11. Configuración',
      sub: [
        { id: 'sec-config-notif', label: '11.2 Notificaciones del taller' }
      ]
    },
    { id: 'sec-horas',      label: '12. Registro de horas de desarrollo' },
    { id: 'sec-avisos-reportes', label: '13. Mesa de ayuda' },
    { id: 'sec-remitos',    label: '14. Remitos de compra-venta y notas de crédito' },
    { id: 'sec-backend',    label: '15. Backend y base de datos SQL' },
    { id: 'sec-contacto',   label: 'Contacto' },
  ];

  scrollTo(id: string): void {
    this.activeSection = id;
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /** Descarga un PDF con absolutamente todo el contenido del manual. */
  async descargarManualPdf(): Promise<void> {
    const contenedor = document.querySelector('.ayuda-content') as HTMLElement | null;
    if (!contenedor || this.generandoPdf) return;
    this.generandoPdf = true;
    try {
      await descargarPdfManual(
        contenedor,
        this.nombreVersionado,
        this.manualSubtitulo,
        `V ${this.appVersion}`
      );
    } finally {
      this.generandoPdf = false;
    }
  }
}
