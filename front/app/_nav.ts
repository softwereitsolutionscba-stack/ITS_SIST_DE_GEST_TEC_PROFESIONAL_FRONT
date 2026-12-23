export interface NavItem {
  name: string;
  url:  string;
  icon: string;
}

export const navItems: NavItem[] = [
  { name: 'Inicio',             url: '/dashboard', icon: 'home'            },
  { name: 'Órdenes de Trabajo', url: '/ordenes',   icon: 'assignment'      },
  { name: 'Presupuestos',       url: '/presupuestos', icon: 'request_quote' },
  { name: 'Clientes / Empresas', url: '/clientes-y-empresas', icon: 'group' },
  { name: 'Técnicos',           url: '/tecnicos',  icon: 'engineering'     },
  { name: 'Tercerizados',       url: '/tercerizados', icon: 'handyman'     },
  { name: 'Remitos',            url: '/gestion-comercial/remito-compraventa', icon: 'receipt_long' },
  { name: 'Usuarios',           url: '/usuarios',  icon: 'manage_accounts' },
  { name: 'Configuración',      url: '/configuracion', icon: 'settings' },
  { name: 'mesa de ayuda soporte', url: '/avisos-reportes', icon: 'support_agent' },
];
