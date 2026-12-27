import { ErrorHandler, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AlmacenApi } from '../datos/almacen-api.service';
import { AuthService } from '../services/auth.service';
import { PermisoKey } from '../../modules/usuarios/permisos.model';

/** Exige sesión y se asegura de que los datos del sistema estén cargados y recientes. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const almacen = inject(AlmacenApi);
  const errores = inject(ErrorHandler);
  const login = inject(Router).parseUrl('/login');
  if (!auth.isLoggedIn()) return login;
  try {
    await almacen.asegurarDatos();
    return auth.isLoggedIn() ? true : login;
  } catch (error) {
    errores.handleError(error);
    return login;
  }
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.parseUrl('/login');
  return auth.getCurrentUserRole() === 'Administrador' ? true : router.parseUrl(auth.moduloInicialUrl());
};

/** Evita entrar por URL a módulos que el usuario no tiene habilitados. */
export const permisoGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.parseUrl('/login');
  const permiso = route.routeConfig?.data?.['permiso'] as PermisoKey | undefined;
  if (!permiso || auth.tienePermiso(permiso)) return true;
  return router.parseUrl(auth.moduloInicialUrl());
};
