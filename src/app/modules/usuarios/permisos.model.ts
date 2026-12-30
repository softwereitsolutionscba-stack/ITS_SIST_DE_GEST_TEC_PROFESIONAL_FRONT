import type { UserRole } from './usuario.model';

/** Módulos a los que se puede dar acceso por usuario. */
export type PermisoKey =
  | 'dashboard'
  | 'ordenes'
  | 'presupuestos'
  | 'clientes-y-empresas'
  | 'tecnicos'
  | 'tercerizados'
  | 'usuarios'
  | 'configuracion'
  | 'controlInterno'
  | 'avisosReportes'
  | 'reportes';

export interface PermisoDef {
  key: PermisoKey;
  label: string;
  descripcion: string;
  icon: string;
  url: string;
}

/** Catálogo ordenado como aparece en el menú lateral. */
export const PERMISOS: PermisoDef[] = [
  { key: 'dashboard',      label: 'Inicio',             descripcion: 'Panel resumen del taller.', icon: 'home',            url: '/dashboard' },
  { key: 'ordenes',        label: 'Órdenes de Trabajo', descripcion: 'Alta, edición y seguimiento de órdenes.', icon: 'assignment', url: '/ordenes' },
  { key: 'presupuestos',   label: 'Presupuestos',       descripcion: 'Generación y seguimiento de presupuestos.', icon: 'request_quote', url: '/presupuestos' },
  { key: 'clientes-y-empresas', label: 'Clientes / Empresas',           descripcion: 'Alta y consulta de clientes y empresas.', icon: 'group', url: '/clientes-y-empresas' },
  { key: 'tecnicos',       label: 'Técnicos',           descripcion: 'Gestión de técnicos y especialidades.', icon: 'engineering', url: '/tecnicos' },
  { key: 'tercerizados',   label: 'Tercerizados',       descripcion: 'Historial interno de trabajos enviados a terceros (solo taller).', icon: 'handyman', url: '/tercerizados' },
  { key: 'reportes',       label: 'Reportes e ingresos', descripcion: 'Dinero cobrado y pendiente en el Inicio, y reportes por período.', icon: 'bar_chart', url: '/reportes' },
  { key: 'usuarios',       label: 'Usuarios',           descripcion: 'Altas, roles y permisos del sistema.', icon: 'manage_accounts', url: '/usuarios' },
  { key: 'configuracion',  label: 'Configuración',      descripcion: 'Parámetros generales y notificaciones.', icon: 'settings', url: '/configuracion' },
  { key: 'avisosReportes', label: 'Mesa de ayuda', descripcion: 'Módulo único de avisos, reportes, notificaciones y mesa de ayuda.', icon: 'support_agent', url: '/avisos-reportes' },
  { key: 'controlInterno', label: 'Horas y licencia de la Mesa de ayuda', descripcion: 'Pestaña privada de registro de horas y licencia dentro del módulo único.', icon: 'schedule', url: '/avisos-reportes?seccion=horas' }
];

/** Acceso sugerido según el rol; se puede ajustar por usuario. */
export const PERMISOS_POR_ROL: Record<UserRole, PermisoKey[]> = {
  'Administrador':   PERMISOS.map(p => p.key),
  'Recepcionista':   ['dashboard', 'ordenes', 'presupuestos', 'clientes-y-empresas', 'tercerizados', 'avisosReportes'],
  'Técnico Interno': ['dashboard', 'ordenes', 'presupuestos', 'avisosReportes'],
  'Técnico Externo': ['ordenes', 'avisosReportes']
};

export function permisosPorRol(rol: UserRole): PermisoKey[] {
  return [...(PERMISOS_POR_ROL[rol] ?? PERMISOS_POR_ROL['Recepcionista'])];
}

export function permisoDeUrl(url: string): PermisoKey | null {
  return PERMISOS.find(p => p.url === url)?.key ?? null;
}

export function urlInicial(permisos: PermisoKey[]): string {
  return PERMISOS.find(p => permisos.includes(p.key))?.url ?? '/ordenes';
}
