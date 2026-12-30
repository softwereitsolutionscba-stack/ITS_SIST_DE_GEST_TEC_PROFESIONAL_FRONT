import { FechaPipe } from '../../core/utils/fecha.pipe';
import { OrdenDirective, PaginadorComponent } from '../../core/ui/tabla';
import { MenuAccionesComponent } from '../../core/ui/menu-acciones.component';
import { VacioComponent } from '../../core/ui/vacio.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';

import { TecnicosListComponent } from './tecnicos-list/tecnicos-list.component';

const routes: Routes = [
  { path: '', component: TecnicosListComponent }
];

@NgModule({
  declarations: [TecnicosListComponent],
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
  ]
})
export class TecnicosModule { }
