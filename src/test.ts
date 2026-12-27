// Entorno de las pruebas. El builder de Angular carga solo todos los archivos .spec.ts.

import 'zone.js/testing';
import { provideHttpClient } from '@angular/common/http';
import { NgModule, provideZoneChangeDetection } from '@angular/core';
import { getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting
} from '@angular/platform-browser-dynamic/testing';

import { Almacen } from './app/core/datos/almacen';
import { AvisosReportesService } from './app/modules/avisos-reportes/avisos-reportes.service';
import { HorasDesarrolloService } from './app/modules/control-interno/horas-desarrollo.service';
import { UsuariosService } from './app/modules/usuarios/usuarios.service';
import { AlmacenLocal } from './testing/almacen.local';
import { AvisosReportesLocal } from './testing/avisos-reportes.local';
import { HorasDesarrolloLocal } from './testing/horas-desarrollo.local';
import { UsuariosLocal } from './testing/usuarios.local';

/** En las pruebas el servidor se reemplaza por dobles que guardan en localStorage. */
@NgModule({
  providers: [
    provideZoneChangeDetection(),
    provideHttpClient(),
    { provide: Almacen, useClass: AlmacenLocal },
    { provide: AvisosReportesService, useClass: AvisosReportesLocal },
    { provide: HorasDesarrolloService, useClass: HorasDesarrolloLocal },
    { provide: UsuariosService, useClass: UsuariosLocal },
  ]
})
class ServidorDePruebaModule {}

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(
  [BrowserDynamicTestingModule, ServidorDePruebaModule],
  platformBrowserDynamicTesting(),
  { teardown: { destroyAfterEach: true }},
);
