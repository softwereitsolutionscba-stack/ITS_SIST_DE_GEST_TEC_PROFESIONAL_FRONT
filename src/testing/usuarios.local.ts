import { Injectable } from '@angular/core';
import { Usuario, UserRole } from '../app/modules/usuarios/usuario.model';
import { PermisoKey, permisosPorRol } from '../app/modules/usuarios/permisos.model';

import type { UsuarioRequest } from '../app/modules/usuarios/usuarios.service';

/** Doble de prueba de UsuariosService: guarda los usuarios en localStorage. */
@Injectable()
export class UsuariosLocal {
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

  private setAll(list: Usuario[]): void {
    localStorage.setItem(this.key, JSON.stringify(list));
  }
}
