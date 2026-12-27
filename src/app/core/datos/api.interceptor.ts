import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

let guardadosEnCurso = 0;

/** Agrega la sesión a cada pedido y la cierra si el servidor ya no la reconoce. */
export const apiInterceptor: HttpInterceptorFn = (pedido, siguiente) => {
  if (!pedido.url.startsWith(environment.apiUrl)) return siguiente(pedido);

  const auth = inject(AuthService);
  const token = auth.getToken();
  const escritura = pedido.method !== 'GET';
  if (escritura) guardadosEnCurso++;

  return siguiente(token ? pedido.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : pedido).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && token && auth.getToken() === token) auth.logout();
      return throwError(() => error);
    }),
    finalize(() => { if (escritura) guardadosEnCurso--; })
  );
};

/** Mientras se guarda, ignora un segundo clic o Enter sobre el mismo control. */
export function evitarDobleEnvio(): () => void {
  return () => {
    let ultimo: Element | null = null;
    const controlar = (evento: Event) => {
      // Los eventos creados por el propio código (descargas, Enter que envía un formulario) no se frenan.
      if (!evento.isTrusted || (evento instanceof KeyboardEvent && evento.key !== 'Enter')) return;
      const origen = evento.target as Element;
      const control = origen.closest?.('button, a, [role=button]') ?? origen;
      if (guardadosEnCurso > 0 && control === ultimo) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
        return;
      }
      ultimo = control;
    };
    ['click', 'keydown'].forEach(tipo => document.addEventListener(tipo, controlar, { capture: true }));
  };
}
