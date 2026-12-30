import { ConexionService } from './conexion.service';

describe('ConexionService', () => {
  it('avisa cuando el servidor o su base no responden y se recupera solo', async () => {
    const servicio = new ConexionService();
    const pedido = spyOn(window, 'fetch').and.rejectWith(new TypeError('sin red'));
    await servicio.comprobar();
    expect(servicio.conectado()).toBeFalse();
    pedido.and.resolveTo(new Response('{"ok":false}', { status: 503 }));
    await servicio.comprobar();
    expect(servicio.conectado()).toBeFalse();
    pedido.and.resolveTo(new Response('{"ok":true}'));
    await servicio.comprobar();
    expect(servicio.conectado()).toBeTrue();
  });
});
