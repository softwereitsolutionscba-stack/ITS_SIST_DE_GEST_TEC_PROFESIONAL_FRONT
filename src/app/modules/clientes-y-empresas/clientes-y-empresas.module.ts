import { FechaPipe } from '../../core/utils/fecha.pipe';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';

import { ClientesListComponent } from './clientes-list/clientes-list.component';
import { ClienteFormComponent } from './cliente-form/cliente-form.component';

const routes: Routes = [
  { path: '', component: ClientesListComponent }
];

@NgModule({
  declarations: [ClientesListComponent, ClienteFormComponent],
  imports: [
    CommonModule,
    FechaPipe,
    RouterModule.forChild(routes),
    ReactiveFormsModule,
    FormsModule
  ],
  exports: [ClienteFormComponent]
})
export class ClientesYEmpresasModule { }