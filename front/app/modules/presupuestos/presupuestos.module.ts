import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { PresupuestosRoutingModule } from './presupuestos-routing.module';
import { PresupuestoFormComponent } from './pages/presupuesto-form/presupuesto-form.component';
import { PresupuestoListComponent } from './pages/presupuesto-list/presupuesto-list.component';
import { PresupuestoPrintComponent } from './pages/presupuesto-print/presupuesto-print.component';
import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';

@NgModule({
  imports: [CommonModule, FormsModule, ReactiveFormsModule, PresupuestosRoutingModule, FechaEntregaPickerComponent],
  declarations: [
    PresupuestoListComponent,
    PresupuestoFormComponent,
    PresupuestoPrintComponent
  ]
})
export class PresupuestosModule {}
