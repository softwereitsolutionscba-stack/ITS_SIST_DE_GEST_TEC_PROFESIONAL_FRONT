import { Component } from '@angular/core';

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
    { id: 'sec-usuarios',   label: '9. Usuarios' },
    {
      id: 'sec-presupuestos', label: '10. Presupuestos',
      sub: [
        { id: 'sec-presupuestos-nuevo',    label: '10.1 Crear un presupuesto' },
        { id: 'sec-presupuestos-imprimir', label: '10.2 Imprimir o descargar' }
      ]
    },
    {
      id: 'sec-configuracion', label: '11. Configuración',
      sub: [
        { id: 'sec-config-notif', label: '11.1 Notificaciones del taller' }
      ]
    },
    { id: 'sec-horas',      label: '12. Registro de horas de desarrollo' },
    { id: 'sec-avisos-reportes', label: '13. mesa de ayuda soporte' },
    { id: 'sec-contacto',   label: 'Contacto' },
  ];

  scrollTo(id: string): void {
    this.activeSection = id;
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
