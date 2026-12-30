import { OrdenDirective, PaginadorComponent } from '../../core/ui/tabla';
import { MenuAccionesComponent } from '../../core/ui/menu-acciones.component';
import { VacioComponent } from '../../core/ui/vacio.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';
import { TercerizadosListComponent } from './tercerizados-list/tercerizados-list.component';

const routes: Routes = [
  { path: '', component: TercerizadosListComponent }
];

@NgModule({
  declarations: [TercerizadosListComponent],
  imports: [
    CommonModule,
    RouterModule.forChild(routes),
    FormsModule,
    FechaEntregaPickerComponent,
    OrdenDirective,
    PaginadorComponent,
    MenuAccionesComponent,
    VacioComponent
  ]
})
export class TercerizadosModule { }
