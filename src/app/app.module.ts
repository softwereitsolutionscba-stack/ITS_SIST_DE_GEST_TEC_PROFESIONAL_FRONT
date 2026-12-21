import { BrowserModule } from '@angular/platform-browser';
import { NgModule, LOCALE_ID, APP_INITIALIZER } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ReactiveFormsModule } from '@angular/forms';
import localeEs from '@angular/common/locales/es';

registerLocaleData(localeEs);

import { AppComponent } from './app.component';
import { DefaultLayoutComponent } from './core/layout';

import { P404Component } from './core/views/error/404.component';
import { LoginComponent } from './core/views/login/login.component';

import { AppRoutingModule } from './app.routing';
import { inicializarMayusculasGlobales } from './core/services/global-uppercase.service';

@NgModule({
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    AppRoutingModule,
    ReactiveFormsModule,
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
  ],
  bootstrap: [ AppComponent ]
})
export class AppModule { }
