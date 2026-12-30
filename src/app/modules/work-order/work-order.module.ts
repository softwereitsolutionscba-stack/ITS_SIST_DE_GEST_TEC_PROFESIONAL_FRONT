import { FechaPipe } from '../../core/utils/fecha.pipe';
import { OrdenDirective, PaginadorComponent } from '../../core/ui/tabla';
import { MenuAccionesComponent } from '../../core/ui/menu-acciones.component';
import { AvisoEdicionComponent } from '../../core/ui/aviso-edicion.component';
import { VacioComponent } from '../../core/ui/vacio.component';
import { PagosOrdenComponent } from './components/pagos-orden/pagos-orden.component';
import { TableroOrdenesComponent } from './components/tablero-ordenes/tablero-ordenes.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { QRCodeComponent } from 'angularx-qrcode';

import { WorkOrderRoutingModule } from './work-order-routing.module';
import { WorkOrderListComponent } from './pages/work-order-list/work-order-list.component';
import { NewWorkOrderComponent } from './pages/new-work-order/new-work-order.component';
import { PrintOrderComponent } from './pages/print-order/print-order.component';
import { PoliticasGarantiaComponent } from './components/politicas-garantia/politicas-garantia.component';
import { RemitoRetiroComponent } from './pages/remito-retiro/remito-retiro.component';
import { ClientesYEmpresasModule } from '../clientes-y-empresas/clientes-y-empresas.module';
import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';

@NgModule({
  imports: [
    CommonModule,
    FechaPipe,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    WorkOrderRoutingModule,
    ClientesYEmpresasModule,
    QRCodeComponent,
    FechaEntregaPickerComponent,
    PoliticasGarantiaComponent,
    OrdenDirective,
    PaginadorComponent,
    MenuAccionesComponent,
    VacioComponent,
    AvisoEdicionComponent,
    PagosOrdenComponent,
    TableroOrdenesComponent
  ],
  declarations: [
    WorkOrderListComponent,
    NewWorkOrderComponent,
    PrintOrderComponent,
    RemitoRetiroComponent
  ]
})
export class NewWorkOrderModule { }
