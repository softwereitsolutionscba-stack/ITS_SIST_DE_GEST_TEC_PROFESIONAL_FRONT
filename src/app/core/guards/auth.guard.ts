import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PermisoKey } from '../../modules/usuarios/permisos.model';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.parseUrl('/login');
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
