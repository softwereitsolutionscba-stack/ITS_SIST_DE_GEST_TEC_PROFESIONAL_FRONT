import { FechaPipe } from '../../core/utils/fecha.pipe';
import { OrdenDirective, PaginadorComponent } from '../../core/ui/tabla';
import { MenuAccionesComponent } from '../../core/ui/menu-acciones.component';
import { VacioComponent } from '../../core/ui/vacio.component';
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
    FormsModule,
    OrdenDirective,
    PaginadorComponent,
    MenuAccionesComponent,
    VacioComponent
  ],
  exports: [ClienteFormComponent]
})
export class ClientesYEmpresasModule { }