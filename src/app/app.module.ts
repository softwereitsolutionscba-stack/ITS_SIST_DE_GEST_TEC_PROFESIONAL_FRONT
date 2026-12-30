import { BrowserModule } from '@angular/platform-browser';
import { ErrorHandler, NgModule, LOCALE_ID, APP_INITIALIZER } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ReactiveFormsModule } from '@angular/forms';
import { RouteReuseStrategy } from '@angular/router';
import localeEs from '@angular/common/locales/es';

registerLocaleData(localeEs);

import { AppComponent } from './app.component';
import { DefaultLayoutComponent } from './core/layout';

import { P404Component } from './core/views/error/404.component';
import { LoginComponent } from './core/views/login/login.component';

import { AppRoutingModule } from './app.routing';
import { Almacen } from './core/datos/almacen';
import { AlmacenApi } from './core/datos/almacen-api.service';
import { apiInterceptor } from './core/datos/api.interceptor';
import { ManejadorErrores } from './core/datos/manejador-errores';
import { BuscadorComponent } from './core/layout/buscador/buscador.component';
import { CargaService } from './core/ui/carga.service';
import { RecrearAlCambiarId } from './core/ui/recrear-al-cambiar-id';
import { CambiarContrasenaComponent } from './core/ui/cambiar-contrasena.component';
import { InstalacionService } from './core/services/instalacion.service';
import { UiGlobalComponent } from './core/ui/ui-global.component';
import { inicializarMayusculasGlobales } from './core/services/global-uppercase.service';

@NgModule({
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    AppRoutingModule,
    ReactiveFormsModule,
    BuscadorComponent,
    UiGlobalComponent,
    CambiarContrasenaComponent,
  ],
  declarations: [
    AppComponent,
    DefaultLayoutComponent,
    P404Component,
    LoginComponent,
  ],
  providers: [
    { provide: LOCALE_ID, useValue: 'es' },
    { provide: APP_INITIALIZER, useFactory: inicializarMayusculasGlobales, multi: true },
    { provide: APP_INITIALIZER, useFactory: (carga: CargaService) => () => carga.vigilarBotones(), deps: [CargaService], multi: true },
    { provide: APP_INITIALIZER, useFactory: (i: InstalacionService) => () => i.escuchar(), deps: [InstalacionService], multi: true },
    { provide: Almacen, useExisting: AlmacenApi },
    { provide: RouteReuseStrategy, useClass: RecrearAlCambiarId },
    { provide: ErrorHandler, useClass: ManejadorErrores },
    provideHttpClient(withInterceptors([apiInterceptor])),
  ],
  bootstrap: [ AppComponent ]
})
export class AppModule { }
