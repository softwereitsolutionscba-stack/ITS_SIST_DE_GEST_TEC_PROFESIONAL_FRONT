import { FechaPipe } from '../../core/utils/fecha.pipe';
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
    FormsModule
  ]
})
export class TecnicosModule { }
