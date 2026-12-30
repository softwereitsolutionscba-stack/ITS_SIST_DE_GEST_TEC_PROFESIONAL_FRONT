import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Error informado por el servidor, con un mensaje apto para mostrar. */
export class ErrorApi extends Error {
  constructor(message: string, readonly estado: number) {
    super(message);
  }
}

/** Mensaje del servidor si lo hay; si no, el texto genérico de la pantalla. */
export function mensajeDeError(error: unknown, porDefecto: string): string {
  return error instanceof ErrorApi ? error.message : porDefecto;
}

/** Pedidos a la API .NET. Las rutas van sin el prefijo `/api`. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private readonly http: HttpClient) {}

  get<T>(ruta: string, context?: HttpContext): Promise<T> {
    return this.pedir(this.http.get<T>(environment.apiUrl + ruta, { context }));
  }

  post<T>(ruta: string, cuerpo: unknown = {}): Promise<T> {
    return this.pedir(this.http.post<T>(environment.apiUrl + ruta, cuerpo));
  }

  /** `undefined` significa "vaciar el campo": JSON lo descartaría, por eso viaja como null. */
  put<T>(ruta: string, cuerpo: object): Promise<T> {
    const datos = Object.fromEntries(Object.entries(cuerpo).map(([k, v]) => [k, v === undefined ? null : v]));
    return this.pedir(this.http.put<T>(environment.apiUrl + ruta, datos));
  }

  delete<T = void>(ruta: string): Promise<T> {
    return this.pedir(this.http.delete<T>(environment.apiUrl + ruta));
  }

  private async pedir<T>(pedido: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(pedido);
    } catch (e) {
      const error = e as HttpErrorResponse;
      throw new ErrorApi(
        error.error?.error ?? (error.status === 0
          ? 'No se pudo conectar con el servidor. Verificá la conexión e intentá de nuevo.'
          : `El servidor respondió con un error (${error.status}).`),
        error.status
      );
    }
  }
}
