/** Recursos con alta, baja y modificación comunes. El valor es su ruta en la API. */
export const RECURSOS = {
  clientes: '/clientes',
  tecnicos: '/tecnicos',
  ordenes: '/ordenes',
  presupuestos: '/presupuestos',
  notasCredito: '/notas-credito',
  remitos: '/remitos-compraventa',
} as const;
export type Recurso = keyof typeof RECURSOS;

export type ClaveConfiguracion =
  | 'nombre-empresa' | 'logo-empresa' | 'imagen-sistema' | 'politica-garantia' | 'etiqueta-usuario' | 'sidebar'
  | 'notificaciones' | 'recepcion' | 'remito' | 'compraventa' | 'nota-credito' | 'presupuesto' | 'campos-presupuesto'
  | 'avisos-reportes' | 'desarrollo' | 'seguridad';

/** Marcas y modelos de un tipo de equipo, sin mezclar categorías. */
export interface CatalogoTipoEquipo {
  marcas: string[];
  /** Cada marca conserva únicamente sus propios modelos. */
  modelosPorMarca: Record<string, string[]>;
}
export type CatalogoEquipos = Record<string, CatalogoTipoEquipo>;

export interface FirmaGuardada {
  nombreUsuario: string;
  nombre: string;
  dataUrl?: string;
  rol?: string;
  fecha?: string;
}

/**
 * Datos compartidos del sistema.
 *
 * Las lecturas son inmediatas, sobre la última copia recibida del servidor, y
 * devuelven copias que se pueden modificar libremente. Las escrituras terminan
 * cuando el servidor confirma, y recién ahí se reflejan en las lecturas.
 */
export abstract class Almacen {
  abstract lista<T>(recurso: Recurso): T[];
  abstract crear<T>(recurso: Recurso, datos: object): Promise<T>;
  /** Modifica solo los campos indicados; `undefined` vacía el campo. */
  abstract actualizar<T>(recurso: Recurso, id: number, cambios: object): Promise<T>;
  abstract borrar(recurso: Recurso, id: number): Promise<void>;

  /** Los pagos se guardan aparte de la orden. Las dos devuelven la orden completa. */
  abstract registrarPago<T>(ordenId: number, pago: { fecha: string; importe: number; medio: string }): Promise<T>;
  abstract quitarPago<T>(ordenId: number, pagoId: string): Promise<T>;

  abstract configuracion<T>(clave: ClaveConfiguracion): T | null;
  abstract guardarConfiguracion(clave: ClaveConfiguracion, valor: unknown): Promise<void>;
  abstract quitarConfiguracion(clave: ClaveConfiguracion): Promise<void>;

  abstract catalogo(): CatalogoEquipos;
  abstract tiposEquipo(): string[];
  abstract agregarAlCatalogo(tipo: string, marca?: string, modelo?: string): Promise<void>;
  abstract especialidades(): string[];
  abstract agregarEspecialidad(nombre: string): Promise<void>;
  abstract firmas(): FirmaGuardada[];

  /** Trae lo último del servidor sin mostrar «Cargando...». */
  abstract refrescar(): Promise<void>;
}
