import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { UserRole } from '../../modules/usuarios/usuario.model';
import { PermisoKey, permisoDeUrl, permisosPorRol, urlInicial } from '../../modules/usuarios/permisos.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly TOKEN_KEY   = 'soporte_token';
  private readonly SESSION_KEY = 'soporte_session';
  private readonly USER_KEY    = 'soporte_user';
  private readonly ROLE_KEY    = 'soporte_rol';
  private readonly UID_KEY     = 'soporte_uid';
  private readonly TEC_KEY     = 'soporte_tecnico_id';
  private readonly PERM_KEY    = 'soporte_permisos';

  constructor(private router: Router) {}

  setSession(
    nombre: string,
    rol: UserRole,
    userId: number,
    tecnicoId?: number,
    permisos?: PermisoKey[]
  ): void {
    localStorage.setItem(this.SESSION_KEY, 'true');
    localStorage.setItem(this.USER_KEY, nombre);
    localStorage.setItem(this.ROLE_KEY, rol);
    localStorage.setItem(this.UID_KEY, String(userId));
    localStorage.setItem(this.PERM_KEY, JSON.stringify(permisos ?? permisosPorRol(rol)));
    if (tecnicoId != null) {
      localStorage.setItem(this.TEC_KEY, String(tecnicoId));
    } else {
      localStorage.removeItem(this.TEC_KEY);
    }
  }

  /** Credencial emitida por el servidor; acompaña cada pedido a la API. */
  setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  limpiarSesion(): void {
    [this.TOKEN_KEY, this.SESSION_KEY, this.USER_KEY, this.ROLE_KEY, this.UID_KEY, this.TEC_KEY, this.PERM_KEY]
      .forEach(k => localStorage.removeItem(k));
  }

  logout(): void {
    this.limpiarSesion();
    this.router.navigate(['/login']);
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  getCurrentUser(): string {
    return localStorage.getItem(this.USER_KEY) ?? 'Administrador';
  }

  getCurrentUserRole(): UserRole {
    return (localStorage.getItem(this.ROLE_KEY) ?? 'Administrador') as UserRole;
  }

  getCurrentUserId(): number {
    return Number(localStorage.getItem(this.UID_KEY) ?? 0);
  }

  getCurrentUserTecnicoId(): number | undefined {
    const val = localStorage.getItem(this.TEC_KEY);
    return val ? Number(val) : undefined;
  }

  /** Permisos de la sesión; si no hay guardados se infieren del rol. */
  getPermisos(): PermisoKey[] {
    const rol = this.getCurrentUserRole();
    if (rol === 'Administrador') return permisosPorRol('Administrador');
    const raw = localStorage.getItem(this.PERM_KEY);
    if (!raw) return permisosPorRol(rol);
    try {
      const data = JSON.parse(raw);
      const guardados = Array.isArray(data) ? data as PermisoKey[] : permisosPorRol(rol);
      // El módulo único mesa de ayuda soporte es de acceso general: se
      // incorpora a sesiones guardadas antes de su alta, sin borrar permisos previos.
      return Array.from(new Set([...guardados, 'avisosReportes' as PermisoKey]));
    } catch {
      return permisosPorRol(rol);
    }
  }

  tienePermiso(permiso: PermisoKey): boolean {
    return this.getPermisos().includes(permiso);
  }

  tienePermisoUrl(url: string): boolean {
    const permiso = permisoDeUrl(url);
    return permiso ? this.tienePermiso(permiso) : true;
  }

  /** Primer módulo al que tiene acceso el usuario de la sesión. */
  moduloInicialUrl(): string {
    return urlInicial(this.getPermisos());
  }
}
