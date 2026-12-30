import { AvisoComponent } from '../../core/ui/aviso.component';
import { OrdenDirective, PaginadorComponent } from '../../core/ui/tabla';
import { MenuAccionesComponent } from '../../core/ui/menu-acciones.component';
import { VacioComponent } from '../../core/ui/vacio.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';
import { SelectModernoComponent } from '../../shared/components/select-moderno/select-moderno.component';
import { ClientesYEmpresasModule } from '../clientes-y-empresas/clientes-y-empresas.module';
import { NotasCreditoRoutingModule } from './notas-credito-routing.module';
import { NotaCreditoFormComponent } from './pages/nota-credito-form/nota-credito-form.component';
import { NotaCreditoListComponent } from './pages/nota-credito-list/nota-credito-list.component';
import { NotaCreditoPrintComponent } from './pages/nota-credito-print/nota-credito-print.component';

@NgModule({
  imports: [CommonModule, OrdenDirective, PaginadorComponent, MenuAccionesComponent, VacioComponent, AvisoComponent, FormsModule, ReactiveFormsModule, NotasCreditoRoutingModule, FechaEntregaPickerComponent, SelectModernoComponent, ClientesYEmpresasModule],
  declarations: [
    NotaCreditoListComponent,
    NotaCreditoFormComponent,
    NotaCreditoPrintComponent
  ]
})
export class NotasCreditoModule {}
