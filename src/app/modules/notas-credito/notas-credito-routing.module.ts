import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { NotaCreditoFormComponent } from './pages/nota-credito-form/nota-credito-form.component';
import { NotaCreditoListComponent } from './pages/nota-credito-list/nota-credito-list.component';
import { NotaCreditoPrintComponent } from './pages/nota-credito-print/nota-credito-print.component';

const routes: Routes = [
  {
    path: '',
    component: NotaCreditoListComponent,
    data: { title: 'Notas de Crédito' }
  },
  {
    path: 'nuevo',
    component: NotaCreditoFormComponent,
    data: { title: 'Nueva Nota de Crédito' }
  },
  {
    path: ':id/editar',
    component: NotaCreditoFormComponent,
    data: { title: 'Editar Nota de Crédito' }
  },
  {
    path: ':id/imprimir',
    component: NotaCreditoPrintComponent,
    data: { title: 'Imprimir Nota de Crédito' }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class NotasCreditoRoutingModule {}
