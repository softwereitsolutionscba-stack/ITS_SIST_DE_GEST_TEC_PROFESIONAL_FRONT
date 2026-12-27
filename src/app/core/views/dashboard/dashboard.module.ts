import { FechaPipe } from '../../../core/utils/fecha.pipe';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';

import { DashboardComponent } from './dashboard.component';
import { DashboardRoutingModule } from './dashboard-routing.module';

@NgModule({
  imports: [
    CommonModule,
    FechaPipe,
    RouterModule,
    DashboardRoutingModule,
    BaseChartDirective,
  ],
  declarations: [ DashboardComponent ],
  providers: [ provideCharts(withDefaultRegisterables()) ]
})
export class DashboardModule { }
