import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, BaseRouteReuseStrategy } from '@angular/router';

/** Al pasar de una orden o presupuesto a otro, la pantalla se abre de nuevo con sus datos. */
@Injectable()
export class RecrearAlCambiarId extends BaseRouteReuseStrategy {
  override shouldReuseRoute(futura: ActivatedRouteSnapshot, actual: ActivatedRouteSnapshot): boolean {
    return super.shouldReuseRoute(futura, actual) && futura.params['id'] === actual.params['id'];
  }
}
