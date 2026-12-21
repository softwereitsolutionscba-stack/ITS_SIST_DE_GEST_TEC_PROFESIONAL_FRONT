import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { PresupuestoFormComponent } from './pages/presupuesto-form/presupuesto-form.component';
import { PresupuestoListComponent } from './pages/presupuesto-list/presupuesto-list.component';
import { PresupuestoPrintComponent } from './pages/presupuesto-print/presupuesto-print.component';

const routes: Routes = [
  {
    path: '',
    data: { title: 'Presupuestos' },
    children: [
      {
        path: '',
        component: PresupuestoListComponent,
        data: { title: 'Listado de Presupuestos' }
      },
      {
        path: 'nuevo',
        component: PresupuestoFormComponent,
        data: { title: 'Nuevo Presupuesto' }
      },
      {
        path: ':id/editar',
        component: PresupuestoFormComponent,
        data: { title: 'Editar Presupuesto' }
      },
      {
        path: ':id/imprimir',
        component: PresupuestoPrintComponent,
        data: { title: 'Imprimir Presupuesto' }
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PresupuestosRoutingModule {}
