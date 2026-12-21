import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AyudaComponent } from './ayuda.component';
import { AyudaRoutingModule } from './ayuda-routing.module';

@NgModule({
  imports: [CommonModule, AyudaRoutingModule],
  declarations: [AyudaComponent]
})
export class AyudaModule {}
