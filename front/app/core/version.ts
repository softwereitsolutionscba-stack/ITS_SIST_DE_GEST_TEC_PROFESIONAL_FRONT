/**
 * Versión visible del sistema.
 *
 * Este archivo es la ÚNICA fuente de la versión del producto. Para publicar un
 * cambio funcional, modificá solo `APP_VERSION`; todas las etiquetas visibles
 * (menú, pie, título del navegador, manual y documentos impresos) se derivan
 * de aquí. `package.json` mantiene la versión de la plantilla CoreUI y no
 * representa la versión de esta aplicación.
 */
export const APP_VERSION = '2.0.39';

/** Etiqueta corta mostrada junto a «Ayuda» y en el pie de la aplicación. */
export const APP_VERSION_LABEL = `V ${APP_VERSION}`;

/** Identidad institucional usada en el título y en el manual. */
export const APP_NOMBRE = 'IT Solutions Gestión Técnica';
export const APP_EMPRESA = 'IT Solutions - Softwere';
/** Teléfono de contacto institucional para documentos y remitos. */
export const APP_TELEFONO_CONTACTO = '3517889788';
export const APP_NOMBRE_VERSIONADO = `${APP_NOMBRE} ${APP_VERSION}`;

/** Título y descripción del documento HTML; los aplica `AppComponent`. */
export const APP_TITULO = APP_NOMBRE_VERSIONADO;
export const APP_DESCRIPCION = `${APP_TITULO} — Sistema de gestión de órdenes de trabajo`;

/** Textos versionados que aparecen en la interfaz y en los comprobantes. */
export const APP_PIE = `${APP_EMPRESA} — Sistema de gestión técnica ${APP_VERSION}`;
export const APP_ENCABEZADO_DOCUMENTO =
  `SISTEMA DE GESTIÓN TÉCNICA ${APP_VERSION} - SOLUCIONES INTEGRALES EN INFORMÁTICA Y DISPOSITIVOS MÓVILES`;
export const APP_GESTION_TECNICA = `Gestión Técnica ${APP_VERSION}`;
export const APP_FIRMA_DOCUMENTO = `${APP_EMPRESA} · ${APP_GESTION_TECNICA}`;
export const APP_FIRMA_PRESUPUESTO =
  `${APP_EMPRESA} · SISTEMA DE GESTIÓN TÉCNICA ${APP_VERSION}`;
export const APP_ETIQUETA_COMERCIAL = `GESTIÓN COMERCIAL · v${APP_VERSION}`;
export const APP_MANUAL_SUBTITULO = `Manual de usuario — ${APP_NOMBRE_VERSIONADO}`;
