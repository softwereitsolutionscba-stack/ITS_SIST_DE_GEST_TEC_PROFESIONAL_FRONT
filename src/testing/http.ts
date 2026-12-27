import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../environments/environment';

/** Responde el próximo pedido a esa ruta y devuelve el cuerpo enviado. */
export async function responder(metodo: string, ruta: string, respuesta: unknown, estado = 200): Promise<any> {
  // Deja correr las promesas previas para que el pedido llegue a salir.
  await new Promise(r => setTimeout(r));
  const pedido = TestBed.inject(HttpTestingController).expectOne(
    p => p.method === metodo && p.urlWithParams === environment.apiUrl + ruta, `${metodo} ${ruta}`);
  pedido.flush(respuesta as object, { status: estado, statusText: String(estado) });
  return pedido.request.body;
}
