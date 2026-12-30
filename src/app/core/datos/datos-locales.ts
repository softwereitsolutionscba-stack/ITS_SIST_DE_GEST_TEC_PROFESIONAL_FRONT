import type { ClaveConfiguracion, Recurso } from './almacen';

/**
 * Claves de localStorage de las versiones que guardaban todo en el navegador.
 * Se usan para importar esos datos al servidor.
 */
export const CLAVE_RECURSO: Record<Recurso, string> = {
  clientes: 'st_clientes-y-empresas',
  tecnicos: 'st_tecnicos',
  ordenes: 'work_orders',
  presupuestos: 'st_presupuestos',
  notasCredito: 'st_notas_credito',
  remitos: 'st_remitos_compraventa',
};

export const CLAVE_CONFIGURACION: Record<ClaveConfiguracion, string> = {
  'nombre-empresa': 'st_nombre_empresa',
  'logo-empresa': 'st_logo_empresa',
  'imagen-sistema': 'st_imagen_sistema',
  'politica-garantia': 'st_politica_garantia',
  'etiqueta-usuario': 'st_etiqueta_usuario',
  'sidebar': 'st_config_sidebar',
  'notificaciones': 'st_config_notificaciones',
  'recepcion': 'st_config_recepcion',
  'remito': 'st_config_remito',
  'compraventa': 'st_config_compraventa',
  'nota-credito': 'st_config_nota_credito',
  'presupuesto': 'st_config_presupuesto',
  'campos-presupuesto': 'st_config_campos_presupuesto',
  'avisos-reportes': 'st_avisos_reportes_config',
  'desarrollo': 'st_config_desarrollo',
  'seguridad': 'st_config_seguridad',
};

/** Estas se guardaban como texto simple, no como JSON. */
export const CONFIGURACION_TEXTO: ClaveConfiguracion[] = ['nombre-empresa', 'imagen-sistema', 'politica-garantia', 'etiqueta-usuario'];

const CLAVE_IMPORTADO = 'st_importado_al_servidor';
/** Registro de ejemplo que la versión anterior creaba sola en cada navegador. */
const HORA_DE_EJEMPLO = 'historico-2026-11-28';

function leer<T>(clave: string, porDefecto: T): T {
  const texto = localStorage.getItem(clave);
  if (!texto) return porDefecto;
  try {
    return (JSON.parse(texto) ?? porDefecto) as T;
  } catch {
    throw new Error(`Los datos guardados en "${clave}" están dañados y no se pueden importar.`);
  }
}

/** Nombres de estado de versiones anteriores. */
function estadoActual(estado: string): string {
  const cambios: Record<string, string> = {
    'En Reparación': 'En Reparación Interna', 'Lista': 'Lista para entregar', 'Confirmada': 'Aceptada'
  };
  return cambios[estado] ?? estado;
}

export interface ResumenLocal { nombre: string; cantidad: number; }

/** Qué hay para importar en este navegador; vacío si no hay nada o ya se importó. */
export function resumenLocal(): ResumenLocal[] {
  if (localStorage.getItem(CLAVE_IMPORTADO)) return [];
  const contar = (nombre: string, clave: string) => {
    try {
      return { nombre, cantidad: leer<unknown[]>(clave, []).length };
    } catch {
      return { nombre: `${nombre} (dañados)`, cantidad: 1 };
    }
  };
  return [
    contar('órdenes', CLAVE_RECURSO.ordenes),
    contar('clientes', CLAVE_RECURSO.clientes),
    contar('técnicos', CLAVE_RECURSO.tecnicos),
    contar('presupuestos', CLAVE_RECURSO.presupuestos),
    contar('notas de crédito', CLAVE_RECURSO.notasCredito),
    contar('remitos', CLAVE_RECURSO.remitos),
  ].filter(r => r.cantidad > 0);
}

/** Los datos no se borran del navegador: quedan como respaldo. */
export function marcarImportado(): void {
  localStorage.setItem(CLAVE_IMPORTADO, new Date().toISOString());
}

/** Arma el cuerpo de `POST /api/importar` con lo guardado en este navegador. */
export function reunirDatosLocales(): Record<string, unknown> {
  const recursos = Object.fromEntries(
    (Object.keys(CLAVE_RECURSO) as Recurso[]).map(r => [r, leer<any[]>(CLAVE_RECURSO[r], [])])
  ) as Record<Recurso, any[]>;
  recursos.ordenes = recursos.ordenes.map(o => ({
    ...o,
    estado: estadoActual(o.estado),
    historial: (o.historial ?? []).map((h: any) => ({ ...h, de: h.de && estadoActual(h.de), a: estadoActual(h.a) })),
  }));

  const configuracion = Object.fromEntries((Object.keys(CLAVE_CONFIGURACION) as ClaveConfiguracion[]).map(clave => [
    clave,
    CONFIGURACION_TEXTO.includes(clave)
      ? localStorage.getItem(CLAVE_CONFIGURACION[clave])
      : leer<unknown>(CLAVE_CONFIGURACION[clave], null)
  ]));

  const tipos = leer<string[]>('tiposEquipo', []);
  const guardado = leer<Record<string, { marcas?: string[]; modelosPorMarca?: Record<string, string[]> }>>('st_catalogo_equipos', {});
  const catalogo = [
    ...tipos.map(tipo => ({ tipo })),
    ...Object.entries(guardado).flatMap(([tipo, c]) => (c.marcas ?? []).flatMap(marca => [
      { tipo, marca },
      ...(c.modelosPorMarca?.[marca.trim().toLocaleLowerCase('es')] ?? []).map(modelo => ({ tipo, marca, modelo })),
    ])),
  ];

  return {
    ...recursos,
    configuracion,
    catalogo,
    usuarios: leer('st_usuarios', []),
    especialidades: leer('st_tecnico_especialidades', []),
    firmas: Object.entries(leer<Record<string, object>>('st_firma_digital', {})).map(([nombreUsuario, f]) => ({ ...f, nombreUsuario })),
    comunicaciones: [...leer<unknown[]>('st_avisos_reportes_avisos', []), ...leer<unknown[]>('st_avisos_reportes_reportes', [])],
    notificaciones: leer('st_avisos_reportes_notificaciones', []),
    areas: leer('st_avisos_reportes_areas', []),
    responsables: leer('st_avisos_reportes_responsables', []),
    actualizaciones: leer('st_avisos_reportes_actualizaciones', []),
    horas: leer<{ id: string }[]>('st_horas_desarrollo', []).filter(h => h.id !== HORA_DE_EJEMPLO),
    licencia: leer('st_licencia_desarrollo', null),
  };
}
