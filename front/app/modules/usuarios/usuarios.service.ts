import { Injectable } from '@angular/core';
import { Usuario, UserRole } from './usuario.model';
import { PermisoKey, permisosPorRol } from './permisos.model';

export interface UsuarioRequest {
  nombre: string;
  nombreUsuario: string;
  email?: string;
  password?: string;
  rol: UserRole;
  permisos?: PermisoKey[];
  tecnicoId?: number;
  activo: boolean;
  passwordLastChange?: string;
  loginAttempts?: number;
  lockedUntil?: string;
}

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly key = 'st_usuarios';

  constructor() {
    this.seed();
  }

  private seed(): void {
    const list = this.getAll();
    const admin = list.find(u => u.nombreUsuario?.trim().toLowerCase() === 'admin');

    if (!admin) {
      list.unshift({
        id: 1,
        nombreUsuario: 'admin',
        nombre: 'Administrador',
        email: 'admin@soporte.com',
        password: 'admin123',
        rol: 'Administrador' as UserRole,
        permisos: permisosPorRol('Administrador'),
        activo: true,
        fechaCreacion: new Date().toISOString().slice(0, 10)
      });
      localStorage.setItem(this.key, JSON.stringify(list));
      return;
    }

    // El administrador siempre debe poder ingresar con las credenciales por defecto.
    const permisosAdmin = permisosPorRol('Administrador');
    const permisosCompletos = !!admin.permisos
      && permisosAdmin.every(p => admin.permisos!.includes(p));
    const necesitaReparacion = admin.password !== 'admin123'
      || admin.activo !== true
      || admin.rol !== 'Administrador'
      || !permisosCompletos;

    if (necesitaReparacion) {
      admin.password = 'admin123';
      admin.activo = true;
      admin.rol = 'Administrador' as UserRole;
      admin.nombre = 'Administrador';
      admin.email = admin.email || 'admin@soporte.com';
      admin.permisos = permisosAdmin;
      localStorage.setItem(this.key, JSON.stringify(list));
    }
  }

  getAll(): Usuario[] {
    const data = localStorage.getItem(this.key);
    return data ? JSON.parse(data) : [];
  }

  authenticate(nombreUsuario: string, password: string): Usuario | null {
    const usuarioIngresado = (nombreUsuario ?? '').trim().toLowerCase();
    return this.getAll().find(u =>
      (u.nombreUsuario ?? '').trim().toLowerCase() === usuarioIngresado &&
      u.password === password &&
      u.activo
    ) ?? null;
  }

  create(request: UsuarioRequest): Usuario {
    const list = this.getAll();
    const nuevo: Usuario = {
      id: Date.now(),
      nombreUsuario: request.nombreUsuario,
      nombre: request.nombre,
      email: request.email,
      password: request.password!,
      rol: request.rol,
      permisos: request.permisos ?? permisosPorRol(request.rol),
      tecnicoId: request.tecnicoId,
      activo: request.activo,
      fechaCreacion: new Date().toISOString().slice(0, 10)
    };
    list.push(nuevo);
    localStorage.setItem(this.key, JSON.stringify(list));
    return nuevo;
  }

  update(id: number, request: UsuarioRequest): Usuario {
    const list = this.getAll();
    const idx = list.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Usuario no encontrado');
    list[idx] = {
      ...list[idx],
      nombre: request.nombre,
      nombreUsuario: request.nombreUsuario,
      email: request.email,
      rol: request.rol,
      permisos: request.permisos ?? permisosPorRol(request.rol),
      tecnicoId: request.tecnicoId ?? undefined,
      activo: request.activo,
      ...(request.password ? { password: request.password } : {})
    };
    localStorage.setItem(this.key, JSON.stringify(list));
    return list[idx];
  }

  delete(id: number): void {
    const list = this.getAll().filter(u => u.id !== id);
    localStorage.setItem(this.key, JSON.stringify(list));
  }

  /** Verifica si un usuario está bloqueado temporalmente */
  estaBloqueado(usuario: Usuario): boolean {
    if (!usuario.lockedUntil) return false;
    return new Date() < new Date(usuario.lockedUntil);
  }

  /** Reinicia los intentos y desbloquea al usuario */
  desbloquear(id: number): Usuario | null {
    const list = this.getAll();
    const idx = list.findIndex(u => u.id === id);
    if (idx === -1) return null;
    list[idx].loginAttempts = 0;
    list[idx].lockedUntil = undefined;
    this.setAll(list);
    return list[idx];
  }

  /** Autenticación con bloqueo integrado */
  autenticarConBloqueo(nombreUsuario: string, password: string): {
    usuario: Usuario | null;
    bloqueado: boolean;
    intentosRestantes: number;
  } {
    const usuario = this.authenticate(nombreUsuario, password);
    if (usuario) {
      this.desbloquear(usuario.id!);
      return { usuario, bloqueado: false, intentosRestantes: 0 };
    }
    const list = this.getAll();
    const u = list.find(u => u.nombreUsuario?.trim().toLowerCase() === nombreUsuario.trim().toLowerCase());
    const intentosRestantes = Math.max(0, 3 - (u?.loginAttempts ?? 0));
    if (this.estaBloqueado(u!)) {
      return { usuario: null, bloqueado: true, intentosRestantes };
    }
    const res = this.registrarIntentoFallido(nombreUsuario);
    const restantes = Math.max(0, 3 - (res.usuario?.loginAttempts ?? 0));
    return { usuario: null, bloqueado: res.bloqueado, intentosRestantes: restantes };
  }

  private registrarIntentoFallido(nombreUsuario: string): { bloqueado: boolean; usuario: Usuario } {
    const list = this.getAll();
    const idx = list.findIndex(u => u.nombreUsuario?.trim().toLowerCase() === nombreUsuario.trim().toLowerCase());
    if (idx === -1) return { bloqueado: false, usuario: null };
    const user = { ...list[idx] };
    user.loginAttempts = (user.loginAttempts ?? 0) + 1;
    if (user.loginAttempts >= 3) {
      user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      user.password = '';
      this.setAll(list);
      return { bloqueado: true, usuario: user };
    }
    this.setAll(list);
    return { bloqueado: false, usuario: user };
  }

  private setAll(list: Usuario[]): void {
    localStorage.setItem(this.key, JSON.stringify(list));
  }
}
