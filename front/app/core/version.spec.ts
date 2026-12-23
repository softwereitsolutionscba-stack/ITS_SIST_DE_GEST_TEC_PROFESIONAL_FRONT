import {
  APP_DESCRIPCION,
  APP_ENCABEZADO_DOCUMENTO,
  APP_ETIQUETA_COMERCIAL,
  APP_FIRMA_DOCUMENTO,
  APP_FIRMA_PRESUPUESTO,
  APP_GESTION_TECNICA,
  APP_MANUAL_SUBTITULO,
  APP_PIE,
  APP_TITULO,
  APP_VERSION,
  APP_VERSION_LABEL
} from './version';

describe('Versión única del sistema', () => {
  it('construye la etiqueta corta desde APP_VERSION', () => {
    expect(APP_VERSION_LABEL).toBe(`V ${APP_VERSION}`);
  });

  it('propaga APP_VERSION a todos los textos visibles', () => {
    const textos = [
      APP_TITULO,
      APP_DESCRIPCION,
      APP_PIE,
      APP_ENCABEZADO_DOCUMENTO,
      APP_GESTION_TECNICA,
      APP_FIRMA_DOCUMENTO,
      APP_FIRMA_PRESUPUESTO,
      APP_ETIQUETA_COMERCIAL,
      APP_MANUAL_SUBTITULO
    ];

    textos.forEach((texto) => expect(texto).toContain(APP_VERSION));
  });
});
