import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { DefaultLayoutComponent } from './core/layout';
import { P404Component } from './core/views/error/404.component';
import { LoginComponent } from './core/views/login/login.component';
import { adminGuard, authGuard, permisoGuard } from './core/guards/auth.guard';
import { RedirectModuloUnificadoComponent } from './core/views/redirect-modulo-unificado.component';
import { GestionComercialComponent } from './modules/gestion-comercial/gestion-comercial.component';
import { RemitoCompraventaComponent } from './modules/gestion-comercial/remito-compraventa.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'login',
    component: LoginComponent,
    data: { title: 'Iniciar Sesión' }
  },
  {
    path: '404',
    component: P404Component,
    data: { title: 'Página no encontrada' }
  },
  {
    path: 'seguimiento/:id',
    loadComponent: () => import('./modules/seguimiento/pages/seguimiento/seguimiento.component').then(m => m.SeguimientoComponent)
  },
  {
    path: 'presupuesto/:enlace',
    loadComponent: () => import('./modules/seguimiento/pages/presupuesto-cliente/presupuesto-cliente.component').then(m => m.PresupuestoClienteComponent)
  },
  {
    path: '',
    component: DefaultLayoutComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: 'dashboard',
        canActivate: [permisoGuard],
        data: { permiso: 'dashboard' },
        loadChildren: () => import('./core/views/dashboard/dashboard.module').then(m => m.DashboardModule)
      },
      {
        path: 'ordenes',
        canActivate: [permisoGuard],
        data: { permiso: 'ordenes' },
        loadChildren: () => import('./modules/work-order/work-order.module').then(m => m.NewWorkOrderModule)
      },
      {
        path: 'reportes',
        canActivate: [permisoGuard],
        data: { permiso: 'reportes' },
        loadComponent: () => import('./core/views/reportes/reportes.component').then(m => m.ReportesComponent)
      },
      {
        path: 'usuarios',
        canActivate: [permisoGuard],
        data: { permiso: 'usuarios' },
        loadChildren: () => import('./modules/usuarios/usuarios.module').then(m => m.UsuariosModule)
      },
      {
        path: 'presupuestos',
        canActivate: [permisoGuard],
        data: { permiso: 'presupuestos' },
        loadChildren: () => import('./modules/presupuestos/presupuestos.module').then(m => m.PresupuestosModule)
      },
      {
        path: 'clientes-y-empresas',
        canActivate: [permisoGuard],
        data: { permiso: 'clientes-y-empresas' },
        loadChildren: () => import('./modules/clientes-y-empresas/clientes-y-empresas.module').then(m => m.ClientesYEmpresasModule)
      },
      {
        path: 'tecnicos',
        canActivate: [permisoGuard],
        data: { permiso: 'tecnicos' },
        loadChildren: () => import('./modules/tecnicos/tecnicos.module').then(m => m.TecnicosModule)
      },
      {
        path: 'tercerizados',
        canActivate: [permisoGuard],
        data: { permiso: 'tercerizados' },
        loadChildren: () => import('./modules/tercerizados/tercerizados.module').then(m => m.TercerizadosModule)
      },
      {
        path: 'gestion-comercial',
        children: [
          { path: '', component: GestionComercialComponent, data: { title: 'Gestión Comercial' } },
          { path: 'remito-compraventa', component: RemitoCompraventaComponent, data: { title: 'Remito de compra-venta' } }
        ]
      },
      {
        path: 'papelera',
        canActivate: [adminGuard],
        loadComponent: () => import('./core/views/papelera/papelera.component').then(m => m.PapeleraComponent)
      },
      {
        path: 'cambios',
        canActivate: [adminGuard],
        loadComponent: () => import('./core/views/cambios/cambios.component').then(m => m.CambiosComponent)
      },
      {
        path: 'configuracion',
        canActivate: [permisoGuard],
        data: { permiso: 'configuracion' },
        loadComponent: () => import('./core/views/configuracion/configuracion.component').then(m => m.ConfiguracionComponent)
      },
      {
        path: 'control-interno',
        canActivate: [permisoGuard],
        data: { permiso: 'controlInterno' },
        component: RedirectModuloUnificadoComponent,
        pathMatch: 'full'
      },
      {
        path: 'mesa-de-ayuda-soporte',
        canActivate: [permisoGuard],
        data: { permiso: 'controlInterno' },
        component: RedirectModuloUnificadoComponent,
        pathMatch: 'full'
      },
      {
        path: 'avisos-reportes',
        canActivate: [permisoGuard],
        data: { permiso: 'avisosReportes' },
        loadComponent: () => import('./modules/avisos-reportes/avisos-reportes.component').then(m => m.AvisosReportesComponent)
      },
      {
        path: 'ayuda',
        loadChildren: () => import('./core/views/ayuda/ayuda.module').then(m => m.AyudaModule)
      },
    ]
  },
  { path: '**', component: P404Component }
];

@NgModule({
  imports: [ RouterModule.forRoot(routes) ],
  exports: [ RouterModule ]
})
export class AppRoutingModule {}
