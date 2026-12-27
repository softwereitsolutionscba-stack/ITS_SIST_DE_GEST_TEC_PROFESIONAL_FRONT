import type { PermisoKey } from './permisos.model';

export type UserRole = 'Administrador' | 'Recepcionista' | 'Técnico Interno' | 'Técnico Externo';

export interface Usuario {
  id: number;
  nombreUsuario: string;
  nombre: string;
  email?: string;
  /** Solo al crear o cambiarla; el servidor nunca la devuelve. */
  password?: string;
  rol: UserRole;
  /** Módulos habilitados para este usuario; si falta se usan los del rol. */
  permisos?: PermisoKey[];
  tecnicoId?: number;
  activo: boolean;
  fechaCreacion?: string;
  /** Fecha de última modificación de contraseña */
  passwordLastChange?: string;
  /** Intentos fallidos de login */
  loginAttempts?: number;
  /** Bloqueado temporalmente */
  lockedUntil?: string;
}
