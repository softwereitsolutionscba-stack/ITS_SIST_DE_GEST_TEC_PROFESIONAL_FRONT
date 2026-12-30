import { Injectable } from '@angular/core';
import { AlmacenApi } from '../../core/datos/almacen-api.service';
import { AuthService } from '../../core/services/auth.service';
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
}

/** Largo mínimo que exige el servidor. */
export const LARGO_MINIMO_PASSWORD = 8;

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  constructor(private readonly almacen: AlmacenApi, private readonly auth: AuthService) {}

  getAll(): Usuario[] {
    return structuredClone(this.almacen.datos.usuarios);
  }

  /** Valida las credenciales en el servidor, abre la sesión y carga los datos. */
  async iniciarSesion(nombreUsuario: string, password: string): Promise<void> {
    const { token } = await this.almacen.api.post<{ token: string }>('/auth/login', { nombreUsuario, password });
    this.auth.setToken(token);
    try {
      await this.almacen.cargar();
    } catch (error) {
      this.auth.limpiarSesion();
      throw error;
    }
  }

  /** Cambia la contraseña propia. La sesión anterior deja de servir: se sigue con la nueva. */
  async cambiarContrasena(actual: string, nueva: string): Promise<void> {
    await this.almacen.escribir(
      this.almacen.api.post<{ token: string }>('/auth/cambiar-contrasena', { actual, nueva }),
      ({ token }) => {
        this.auth.setToken(token);
        this.almacen.datos.debeCambiarContrasena = false;
      }
    );
  }

  create(request: UsuarioRequest): Promise<Usuario> {
    return this.almacen.escribir(this.almacen.api.post<Usuario>('/usuarios', this.cuerpo(request)), u => {
      this.almacen.datos.usuarios.push(u);
    });
  }

  update(id: number, request: UsuarioRequest): Promise<Usuario> {
    return this.almacen.escribir(this.almacen.api.put<Usuario>(`/usuarios/${id}`, this.cuerpo(request)), u => this.reemplazar(u));
  }

  delete(id: number): Promise<void> {
    return this.almacen.escribir(this.almacen.api.delete(`/usuarios/${id}`), () => {
      this.almacen.datos.usuarios = this.almacen.datos.usuarios.filter(u => u.id !== id);
    });
  }

  /** Verifica si un usuario está bloqueado temporalmente */
  estaBloqueado(usuario: Usuario): boolean {
    if (!usuario.lockedUntil) return false;
    return new Date() < new Date(usuario.lockedUntil);
  }

  /** Reinicia los intentos y desbloquea al usuario */
  desbloquear(id: number): Promise<Usuario> {
    return this.almacen.escribir(this.almacen.api.post<Usuario>(`/usuarios/${id}/desbloquear`), u => this.reemplazar(u));
  }

  private reemplazar(usuario: Usuario): void {
    this.almacen.datos.usuarios = this.almacen.datos.usuarios.map(u => u.id === usuario.id ? usuario : u);
  }

  /** Solo lo que se puede editar: los intentos, bloqueos y fechas los lleva el servidor. */
  private cuerpo(r: UsuarioRequest): object {
    return {
      nombre: r.nombre,
      nombreUsuario: r.nombreUsuario,
      email: r.email,
      rol: r.rol,
      permisos: r.permisos ?? permisosPorRol(r.rol),
      tecnicoId: r.tecnicoId,
      activo: r.activo,
      ...(r.password ? { password: r.password } : {})
    };
  }
}
