import { AvisoEdicionComponent } from '../../core/ui/aviso-edicion.component';
import { AvisoComponent } from '../../core/ui/aviso.component';
import { FechaPipe } from '../../core/utils/fecha.pipe';
import { OrdenDirective, PaginadorComponent } from '../../core/ui/tabla';
import { MenuAccionesComponent } from '../../core/ui/menu-acciones.component';
import { VacioComponent } from '../../core/ui/vacio.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { PresupuestosRoutingModule } from './presupuestos-routing.module';
import { PresupuestoFormComponent } from './pages/presupuesto-form/presupuesto-form.component';
import { PresupuestoListComponent } from './pages/presupuesto-list/presupuesto-list.component';
import { PresupuestoPrintComponent } from './pages/presupuesto-print/presupuesto-print.component';
import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';

@NgModule({
  imports: [CommonModule, OrdenDirective, PaginadorComponent, MenuAccionesComponent, VacioComponent, AvisoComponent, AvisoEdicionComponent, FechaPipe, FormsModule, ReactiveFormsModule, PresupuestosRoutingModule, FechaEntregaPickerComponent],
  declarations: [
    PresupuestoListComponent,
    PresupuestoFormComponent,
    PresupuestoPrintComponent
  ]
})
export class PresupuestosModule {}
