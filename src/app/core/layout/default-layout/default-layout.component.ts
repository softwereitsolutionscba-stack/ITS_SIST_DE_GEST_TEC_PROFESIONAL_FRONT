import { AvisosService } from '../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../core/ui/confirmacion.service';
import { CambiosSinGuardarService } from '../../../core/ui/cambios-sin-guardar';
import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { navItems, NavItem } from '../../../_nav';
import { AuthService } from '../../services/auth.service';
import { NotificacionesService, NotificacionTaller } from '../../services/notificaciones.service';
import { LogoEmpresaService } from '../../services/logo-empresa.service';
import { linkWhatsApp, TELEFONO_SOPORTE_DESARROLLADOR } from '../../utils/whatsapp.utils';
import { AlmacenApi } from '../../datos/almacen-api.service';
import { alHaberNovedades, NovedadesService } from '../../services/novedades.service';
import { ConexionService } from '../../services/conexion.service';
import { InstalacionService } from '../../services/instalacion.service';
import { TemaService } from '../../services/tema.service';
import { APP_PIE, APP_VERSION, APP_VERSION_LABEL } from '../../version';

@Component({
  standalone: false,
  selector: 'app-default-layout',
  templateUrl: './default-layout.component.html',
  styleUrls: ['./default-layout.component.scss']
})
export class DefaultLayoutComponent implements OnInit, OnDestroy {
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly cambios = inject(CambiosSinGuardarService);
  private readonly almacen = inject(AlmacenApi);
  readonly conexion = inject(ConexionService);
  private readonly novedades = inject(NovedadesService);
  readonly instalacion = inject(InstalacionService);
  readonly tema = inject(TemaService);
  cambiandoContrasena = false;

  public currentYear = new Date().getFullYear();
  public readonly appVersion = APP_VERSION;
  public readonly appVersionLabel = APP_VERSION_LABEL;
  public readonly appPie = APP_PIE;
  public currentUser = '';
  public sidebarCollapsed = false;
  public sidebarOpen = false;
  public userMenuOpen = false;
  public notifPanelOpen = false;
  public notificaciones: NotificacionTaller[] = [];
  private sidebarHoverTimer: any;
  private routerSubscription?: Subscription;

  constructor(
    readonly authService: AuthService,
    private notificacionesService: NotificacionesService,
    private logoService: LogoEmpresaService,
    private router: Router
  ) {
    this.currentUser = this.authService.getCurrentUser();
    alHaberNovedades(() => this.cargarNotificaciones());
  }

  ngOnInit(): void {
    this.tema.aplicar();
    this.sidebarCollapsed = window.innerWidth > 768;
    this.cargarNotificaciones();
    this.conexion.iniciar();
    this.novedades.iniciar();
    this.routerSubscription = this.router.events.subscribe((evento) => {
      if (evento instanceof NavigationEnd) {
        this.closeNotifPanel();
      }
    });
  }

  ngOnDestroy(): void {
    this.tema.quitar();
    clearTimeout(this.sidebarHoverTimer);
    this.conexion.detener();
    this.novedades.detener();
    this.routerSubscription?.unsubscribe();
  }

  /** Cierra el panel al interactuar fuera de la campana, por ejemplo en el sidebar. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.notifPanelOpen) return;
    const objetivo = event.target as HTMLElement | null;
    if (objetivo?.closest('.notif-wrap')) return;
    this.closeNotifPanel();
  }

  onSidebarEnter(): void {
    this.closeNotifPanel();
    if (window.innerWidth <= 768) return;
    clearTimeout(this.sidebarHoverTimer);
    this.sidebarCollapsed = false;
  }

  onSidebarLeave(): void {
    if (window.innerWidth <= 768) return;
    clearTimeout(this.sidebarHoverTimer);
    this.sidebarHoverTimer = setTimeout(() => {
      this.sidebarCollapsed = true;
    }, 220);
  }

  private cargarNotificaciones(): void {
    this.notificaciones = this.notificacionesService.getNotificaciones();
  }

  toggleNotifPanel(): void {
    this.notifPanelOpen = !this.notifPanelOpen;
    if (this.notifPanelOpen) this.cargarNotificaciones();
  }

  closeNotifPanel(): void { this.notifPanelOpen = false; }

  async irANotificacion(notificacion: NotificacionTaller): Promise<void> {
    this.closeNotifPanel();
    await this.notificacionesService.marcarLeidaSiCorresponde(notificacion);
    this.router.navigateByUrl(notificacion.ruta);
  }

  async marcarAbandonado(notificacion: NotificacionTaller, event: Event): Promise<void> {
    event.stopPropagation();
    if (notificacion.ordenId == null) return;
    const acepta = await this.confirmacion.preguntar({
      titulo: '¿Marcar como abandonada?', nombre: `Orden #${notificacion.ordenId} · ${notificacion.titulo}`,
      detalle: 'Esta acción cierra la orden.', aceptar: 'Marcar abandonada', peligro: true
    });
    if (!acepta) return;
    await this.notificacionesService.marcarAbandonado(notificacion.ordenId);
    this.avisos.mostrar('success', 'Orden marcada como abandonada.');
    this.cargarNotificaciones();
  }

  get debeCambiarContrasena(): boolean {
    return this.almacen.datos.debeCambiarContrasena === true;
  }

  get currentUserRole(): string {
    return this.authService.getCurrentUserRole();
  }

  /** Logo cargado desde Configuración por la empresa que contrató el sistema. */
  get logoEmpresaUrl(): string | null {
    return this.logoService.getDataUrl();
  }

  /** Contacto institucional del taller, abre WhatsApp con el número de la empresa. */
  get contactoWhatsAppUrl(): string {
    return linkWhatsApp(TELEFONO_SOPORTE_DESARROLLADOR, 'Hola IT Solutions, quisiera hacer una consulta.');
  }

  /** El menú respeta los permisos guardados para el usuario que inició sesión. */
  get navItemsFiltrados(): NavItem[] {
    const rol = this.authService.getCurrentUserRole();
    return navItems.filter(
      i => i.url !== '/avisos-reportes' &&
        // El historial de tercerizados es de uso interno del taller.
        !(i.url === '/tercerizados' && rol === 'Técnico Externo') &&
        !(['/papelera', '/cambios'].includes(i.url) && rol !== 'Administrador') &&
        this.authService.tienePermisoUrl(i.url)
    );
  }

  /** Entrada del módulo único, ubicada en el pie del menú justo encima de Ayuda. */
  get mesaAyudaItem(): NavItem | undefined {
    return navItems.find(
      i => i.url === '/avisos-reportes' && this.authService.tienePermisoUrl(i.url)
    );
  }

  toggleSidebar(): void { this.closeNotifPanel(); this.sidebarOpen = !this.sidebarOpen; }
  toggleCollapse(): void { this.closeNotifPanel(); this.sidebarCollapsed = !this.sidebarCollapsed; }
  closeSidebar(): void { this.closeNotifPanel(); this.sidebarOpen = false; }
  toggleUserMenu(): void { this.userMenuOpen = !this.userMenuOpen; }
  closeUserMenu(): void { this.userMenuOpen = false; }
  async logout(): Promise<void> {
    if (await this.cambios.puedeSalir()) this.authService.logout();
  }
}
