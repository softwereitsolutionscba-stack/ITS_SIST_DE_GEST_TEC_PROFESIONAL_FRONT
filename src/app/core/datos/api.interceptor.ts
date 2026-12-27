import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { CargaService } from '../ui/carga.service';

/** Agrega la sesión a cada pedido y la cierra si el servidor ya no la reconoce. */
export const apiInterceptor: HttpInterceptorFn = (pedido, siguiente) => {
  if (!pedido.url.startsWith(environment.apiUrl)) return siguiente(pedido);

  const auth = inject(AuthService);
  const carga = inject(CargaService);
  const token = auth.getToken();
  const escritura = pedido.method !== 'GET';
  carga.empezar(escritura);

  return siguiente(token ? pedido.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : pedido).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && token && auth.getToken() === token) auth.logout();
      return throwError(() => error);
    }),
    finalize(() => carga.terminar(escritura))
  );
};
