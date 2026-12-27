import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { cambiosSinGuardarGuard } from '../../core/ui/cambios-sin-guardar';
import { WorkOrderListComponent } from './pages/work-order-list/work-order-list.component';
import { NewWorkOrderComponent } from './pages/new-work-order/new-work-order.component';
import { PrintOrderComponent } from './pages/print-order/print-order.component';
import { RemitoRetiroComponent } from './pages/remito-retiro/remito-retiro.component';

const routes: Routes = [
  {
    path: '',
    data: { title: 'Órdenes de Trabajo' },
    children: [
      {
        path: '',
        component: WorkOrderListComponent,
        data: { title: 'Listado de Órdenes' }
      },
      {
        path: 'nueva',
        component: NewWorkOrderComponent,
        canDeactivate: [cambiosSinGuardarGuard],
        data: { title: 'Nueva Orden' }
      },
      {
        path: ':id/editar',
        component: NewWorkOrderComponent,
        canDeactivate: [cambiosSinGuardarGuard],
        data: { title: 'Editar Orden' }
      },
      {
        path: ':id/imprimir',
        component: PrintOrderComponent,
        data: { title: 'Imprimir Orden' }
      },
      {
        path: ':id/remito',
        component: RemitoRetiroComponent,
        data: { title: 'Remito de retiro' }
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class WorkOrderRoutingModule {}
