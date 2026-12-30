import { AvisoComponent } from '../../../core/ui/aviso.component';
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfiguracionPresupuestoService } from '../../../modules/work-order/configuracion-presupuesto.service';
import { TiposEquipoService } from '../../../modules/work-order/tipos-equipo.service';
import { formatearImporte, normalizarImporte } from '../../../core/utils/importes.utils';
import {
  CanalNotificacion,
  ClaveReglaNotificacion,
  ConfiguracionNotificaciones,
  ConfiguracionNotificacionesService,
  MENSAJES_PROFESIONALES,
  ReglaNotificacion
} from '../../services/configuracion-notificaciones.service';
import { LogoEmpresa, LogoEmpresaService } from '../../services/logo-empresa.service';
import { NombreEmpresaService } from '../../services/nombre-empresa.service';
import { HorasDesarrolloService } from '../../../modules/control-interno/horas-desarrollo.service';
import { PoliticaGarantiaService } from '../../services/politica-garantia.service';
import { ConfiguracionCompraventaService, DatosEmpresaCompraventa } from '../../services/configuracion-compraventa.service';
import { ImportarDatosComponent } from './importar-datos.component';
import { ConfiguracionSeguridadService } from '../../services/configuracion-seguridad.service';
import { ConfiguracionRecepcionService } from '../../services/configuracion-recepcion.service';

interface ReglaConfigurable {
  clave: ClaveReglaNotificacion;
  titulo: string;
  descripcion: string;
  valor: ReglaNotificacion;
  conParametro: boolean;
  etiquetaParametro: string;
  variables: string;
}

@Component({
  selector: 'app-configuracion',
  standalone: true,
  imports: [AvisoComponent, CommonModule, FormsModule, RouterLink, ImportarDatosComponent],
  template: `
    <div class="config-page">
      <div class="page-actions" style="justify-content: flex-end; margin-bottom: 16px;">
        <button type="button" class="btn-solid btn-solid--orange" routerLink="/dashboard">
          <span class="material-symbols-outlined">arrow_back</span>
          Volver al inicio
        </button>
      </div>
      <app-importar-datos></app-importar-datos>

      <div class="config-card config-card--logo" *ngIf="licenciaFinal">
        <div class="config-header">
          <span class="material-symbols-outlined">business</span>
          <div>
            <h2>Datos de la empresa contratante</h2>
            <p>Logo y nombre que se muestran al contratar el sistema</p>
          </div>
        </div>

        <div class="config-body">
          <p class="config-intro">
            Cargá la imagen y el nombre de la empresa que contrató el sistema. El logo se muestra en el encabezado, en los presupuestos y en la copia de la orden que se le entrega al cliente; el nombre se usa en el saludo del Inicio.
          </p>

          <div class="logo-preview">
            <img *ngIf="logoVistaPrevia" [src]="logoVistaPrevia" alt="Vista previa del logo de la empresa" />
            <span *ngIf="!logoVistaPrevia" class="material-symbols-outlined">add_photo_alternate</span>
          </div>

          <input #logoInput class="logo-input" type="file" accept="image/png,image/jpeg"
                 aria-label="Archivo del logo de la empresa" (change)="onLogoSeleccionado($event)" />

          <div class="config-actions logo-actions">
            <button type="button" class="btn-light" (click)="logoInput.click()">
              <span class="material-symbols-outlined">folder_open</span>
              Elegir imagen
            </button>
            <button type="button" class="btn-save" [disabled]="!logoPendiente" (click)="guardarLogo()">
              <span class="material-symbols-outlined">save</span>
              Guardar logo
            </button>
            <button type="button" class="btn-danger" *ngIf="logoActual" (click)="quitarLogo()">
              <span class="material-symbols-outlined">delete</span>
              Quitar logo
            </button>
          </div>

          <small *ngIf="logoPendiente">Seleccionado: {{ logoPendiente.nombre }}. Guardalo para aplicarlo.</small>
          <small>PNG o JPG de hasta 2 MB.</small>
          <app-aviso [(texto)]="logoMensaje" [error]="logoError"></app-aviso>

          <div class="nombre-empresa">
            <label for="nombreEmpresa">Nombre de la empresa</label>
            <input id="nombreEmpresa" name="nombreEmpresa" type="text" maxlength="80"
                   placeholder="Ej: It Solutions" [(ngModel)]="nombreEmpresa" />
            <div class="config-actions logo-actions">
              <button type="button" class="btn-save" (click)="guardarNombreEmpresa()">
                <span class="material-symbols-outlined">save</span>
                Guardar nombre
              </button>
              <button type="button" class="btn-danger" *ngIf="nombreEmpresaGuardado" (click)="quitarNombreEmpresa()">
                <span class="material-symbols-outlined">delete</span>
                Quitar nombre
              </button>
            </div>
            <app-aviso [(texto)]="nombreMensaje" [error]="nombreError"></app-aviso>
          </div>
        </div>
      </div>

      <div class="config-card">
        <div class="config-header">
          <span class="material-symbols-outlined">settings</span>
          <div>
            <h2>Configuración</h2>
            <p>Presupuestos</p>
          </div>
        </div>

        <div class="config-body">
          <div class="config-select-frame">
            <div class="config-select-frame__head">
              <span class="material-symbols-outlined">calendar_month</span>
              <label for="diasUnico">Días disponibles para "Presupuesto por" y día por defecto</label>
              <span class="config-select-frame__badge">{{ diasPorDefecto }} días</span>
            </div>
            <select class="select-moderno" id="diasUnico"
                    [ngModel]="diasPorDefecto" (ngModelChange)="onDiaUnicoChange($event)">
              <option *ngFor="let d of opcionesDias" [ngValue]="d">{{ d }} días</option>
            </select>
            <small>El día elegido es el único disponible en los presupuestos nuevos y se aplica por defecto.</small>
          </div>

          <label for="costoPresupuesto">Costo de presupuesto general por defecto</label>
          <div class="config-prefix">
            <span>$</span>
            <input id="costoPresupuesto" type="text" [(ngModel)]="costoTexto"
              (ngModelChange)="onCostoInput()"
              placeholder="Ej: 4.999,50" autocomplete="off" />
          </div>
          <small>Es el valor inicial de los presupuestos nuevos. Se carga solo desde la configuración; en cada orden se muestra el valor configurado y no se puede editar directamente.</small>

          <label for="costoMinimoReparacion">Costo mínimo de reparación al ingresar (Carga directa)</label>
          <div class="config-prefix">
            <span>$</span>
            <input id="costoMinimoReparacion" type="text" [(ngModel)]="costoMinimoTexto"
              placeholder="Ej: 5.000" autocomplete="off" />
          </div>
          <small>Aplica por defecto al ingresar una orden por Carga directa. Es independiente del monto total y de la seña.</small>

          <label for="costoMinimoPresupuesto">Costo mínimo de reparación al ingresar (Presupuesto)</label>
          <div class="config-prefix">
            <span>$</span>
            <input id="costoMinimoPresupuesto" type="text" [(ngModel)]="costoMinimoPresupuestoTexto"
              placeholder="Ej: 5.000" autocomplete="off" />
          </div>
          <small>Aplica por defecto al ingresar una orden por Presupuesto. Es independiente del valor del presupuesto.</small>

          <label for="recargoUrgenciaTipo">Recargo por reparación urgente</label>
          <select class="select-moderno" id="recargoUrgenciaTipo" [(ngModel)]="recargoUrgenciaTipo">
            <option value="porcentaje">Porcentaje adicional</option>
            <option value="importeFijo">Importe fijo adicional</option>
          </select>

          <label for="recargoUrgenciaValor">
            {{ recargoUrgenciaTipo === 'porcentaje' ? 'Porcentaje adicional' : 'Importe fijo adicional' }}
          </label>
          <div class="config-prefix">
            <span>{{ recargoUrgenciaTipo === 'porcentaje' ? '%' : '$' }}</span>
            <input id="recargoUrgenciaValor" type="text" [(ngModel)]="recargoUrgenciaValorTexto"
              placeholder="Ej: 10" autocomplete="off" />
          </div>
          <small>Se aplica solo si Urgente está activado. Prioridad, Estado y el precio sin recargo no se modifican.</small>

          <div class="config-costos-minimos">
            <label>Costos mínimos por tipo de equipo</label>
            <small>Se graban automáticamente cuando cargás un costo mínimo en una orden de trabajo (según el equipo y la modalidad). Podés modificarlos aquí cuando sea necesario. Si no hay uno, se usa el costo mínimo general de esa modalidad.</small>
            <div class="config-costos-minimos__grid">
              <div class="config-costo-minimo" *ngFor="let equipo of tiposEquipoConfigurables">
                <span class="config-costo-minimo__equipo">{{ equipo }}</span>
                <span class="config-costo-minimo__modo">Carga directa</span>
                <div class="config-prefix">
                  <span>$</span>
                  <input type="text" [attr.aria-label]="'Costo mínimo Carga directa para ' + equipo"
                    [ngModel]="costosMinimosPorEquipo[equipo] || ''"
                    (ngModelChange)="costosMinimosPorEquipo[equipo] = $event"
                    placeholder="Sin mínimo" autocomplete="off" />
                </div>
                <span class="config-costo-minimo__modo">Presupuesto</span>
                <div class="config-prefix">
                  <span>$</span>
                  <input type="text" [attr.aria-label]="'Costo mínimo Presupuesto para ' + equipo"
                    [ngModel]="costosMinimosPorEquipoPresupuesto[equipo] || ''"
                    (ngModelChange)="costosMinimosPorEquipoPresupuesto[equipo] = $event"
                    placeholder="Sin mínimo" autocomplete="off" />
                </div>
              </div>
            </div>
          </div>

          <div class="config-costos-minimos">
            <label>Valor del presupuesto por tipo de equipo</label>
            <small>Es el valor del diagnóstico, distinto del costo mínimo de reparación. Se graba cuando lo cargás en una orden y podés editarlo aquí.</small>
            <div class="config-costos-minimos__grid">
              <div class="config-costo-minimo" *ngFor="let equipo of tiposEquipoConfigurables">
                <span class="config-costo-minimo__equipo">{{ equipo }}</span>
                <span class="config-costo-minimo__modo">Valor del presupuesto</span>
                <div class="config-prefix">
                  <span>$</span>
                  <input type="text" [attr.aria-label]="'Valor del presupuesto para ' + equipo"
                    [ngModel]="valorPresupuestoPorEquipo[equipo] || ''"
                    (ngModelChange)="valorPresupuestoPorEquipo[equipo] = $event"
                    placeholder="Sin valor" autocomplete="off" />
                </div>
              </div>
            </div>
          </div>

          <label class="config-checkbox">
            <input type="checkbox" [(ngModel)]="sinCostoPresupuesto" (change)="onSinCostoChange()" />
            Presupuesto sin costo por defecto
          </label>
          <small>Si está marcado, el valor se guarda en 0 y las nuevas órdenes se cargan sin costo.</small>

          <label class="config-checkbox">
            <input type="checkbox" [(ngModel)]="opcionCobrarCargaDirecta" (change)="mensaje = ''" />
            Opción de cobrar presupuesto en Carga directa
          </label>
          <small>Si está marcado, la Carga directa permite elegir si el presupuesto se cobra o no al aceptarlo.</small>

          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardar()">
              <span class="material-symbols-outlined">save</span>
              Guardar
            </button>
            <app-aviso [(texto)]="mensaje" [error]="mensajeError"></app-aviso>
          </div>
        </div>
      </div>

      <div class="config-card">
        <div class="config-header">
          <span class="material-symbols-outlined">verified</span>
          <div>
            <h2>Políticas de garantía</h2>
            <p>Texto que se imprime en órdenes, presupuestos y remitos. Solo se edita aquí.</p>
          </div>
        </div>

        <div class="config-body">
          <label for="politicaGarantia">Política de garantía (admite HTML básico como <code>&lt;strong&gt;</code>)</label>
          <textarea id="politicaGarantia" name="politicaGarantia" rows="12"
            [(ngModel)]="politicaGarantia"
            placeholder="Escribí la política de garantía que se muestra en los comprobantes..."></textarea>

          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardarPoliticaGarantia()">
              <span class="material-symbols-outlined">save</span>
              Guardar política
            </button>
            <button type="button" class="btn-light" (click)="restablecerPoliticaGarantia()">
              <span class="material-symbols-outlined">restart_alt</span>
              Restablecer
            </button>
            <app-aviso [(texto)]="politicaGarantiaMensaje"></app-aviso>
          </div>
        </div>
      </div>

      <div class="config-card">
        <div class="config-header">
          <span class="material-symbols-outlined">receipt_long</span>
          <div>
            <h2>Políticas de compra-venta</h2>
            <p>Texto que se carga por defecto en los remitos de compra-venta de equipos.</p>
          </div>
        </div>
        <div class="config-body">
          <label for="politicaCompraventa">Política de compra-venta</label>
          <textarea id="politicaCompraventa" name="politicaCompraventa" rows="6"
            [(ngModel)]="politicaCompraventa"
            placeholder="Condiciones de compra-venta, verificación del equipo y responsabilidades..."></textarea>
          <small>Podés editarla al emitir cada remito; el texto configurado queda como valor inicial.</small>
          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardarPoliticaCompraventa()">
              <span class="material-symbols-outlined">save</span>
              Guardar política
            </button>
            <button type="button" class="btn-light" (click)="restablecerPoliticaCompraventa()">
              <span class="material-symbols-outlined">restart_alt</span>
              Restablecer
            </button>
            <app-aviso [(texto)]="politicaCompraventaMensaje"></app-aviso>
          </div>

          <h3 class="config-subtitle">Datos de IT Solutions - Softwere para remitos y notas de crédito</h3>
          <small>Se cargan automáticamente cuando elegís IT Solutions - Softwere como empresa en un remito o nota de crédito.</small>
          <label for="empresaRazonSocial">Razón social</label>
          <input id="empresaRazonSocial" type="text" [(ngModel)]="empresaCompraventa.razonSocial" placeholder="IT Solutions" />
          <label for="empresaCuit">CUIT</label>
          <input id="empresaCuit" type="text" [(ngModel)]="empresaCompraventa.cuit" placeholder="CUIT" />
          <label for="empresaContacto">Contacto</label>
          <input id="empresaContacto" type="text" [(ngModel)]="empresaCompraventa.contacto" placeholder="Persona de contacto" />
          <label for="empresaTelefono">Teléfono</label>
          <input id="empresaTelefono" type="text" [(ngModel)]="empresaCompraventa.telefono" placeholder="Teléfono" />
          <label for="empresaEmail">Email</label>
          <input id="empresaEmail" type="email" [(ngModel)]="empresaCompraventa.email" placeholder="correo@ejemplo.com" />
          <label for="empresaDomicilio">Domicilio</label>
          <input id="empresaDomicilio" type="text" [(ngModel)]="empresaCompraventa.domicilio" placeholder="Domicilio" />
          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardarDatosEmpresa()">
              <span class="material-symbols-outlined">save</span>
              Guardar datos de la empresa
            </button>
            <app-aviso [(texto)]="empresaMensaje"></app-aviso>
          </div>
        </div>
      </div>

      <div class="config-card">
        <div class="config-header">
          <span class="material-symbols-outlined">engineering</span>
          <div>
            <h2>Recepción de equipos</h2>
            <p>Quién puede figurar como "Recibido por" en las órdenes de trabajo.</p>
          </div>
        </div>

        <div class="config-body">
          <label class="config-checkbox">
            <input type="checkbox" [(ngModel)]="permitirTecnicosRecibir" />
            <span>Permitir que los técnicos activos reciban equipos</span>
          </label>
          <small *ngIf="permitirTecnicosRecibir">
            Los técnicos activos se agregan al desplegable "Recibido por" de las órdenes de trabajo.
          </small>
          <small *ngIf="!permitirTecnicosRecibir">
            Solo aparece el personal activo de mostrador. Los técnicos no se muestran.
          </small>
          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardarConfiguracionRecepcion()">
              <span class="material-symbols-outlined">save</span>
              Guardar
            </button>
            <app-aviso [(texto)]="mensajeRecepcion"></app-aviso>
          </div>
        </div>
      </div>

      <div class="config-card">
        <div class="config-header">
          <span class="material-symbols-outlined">lock_reset</span>
          <div>
            <h2>Contraseñas</h2>
            <p>Qué pasa cuando alguien entra por primera vez.</p>
          </div>
        </div>

        <div class="config-body">
          <label class="config-checkbox">
            <input type="checkbox" [(ngModel)]="pedirCambioInicial" />
            <span>Pedir que cada persona cambie su contraseña en el primer ingreso</span>
          </label>
          <small>
            Al activarlo, quien entre con una contraseña que le puso otra persona va a tener que elegir una propia para seguir.
            Conviene activarlo cuando el sistema ya esté en uso.
          </small>
          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardarSeguridad()">
              <span class="material-symbols-outlined">save</span>
              Guardar
            </button>
            <app-aviso [(texto)]="mensajeSeguridad"></app-aviso>
          </div>
        </div>
      </div>

      <div class="config-card config-card--notif">
        <div class="config-header">
          <span class="material-symbols-outlined">notifications</span>
          <div>
            <h2>Notificaciones del taller</h2>
            <p>Reglas, canales y mensajes configurables</p>
          </div>
        </div>

        <div class="config-body">
          <p class="config-intro">
            Definí qué avisos se muestran en el panel de notificaciones y con qué mensaje se envía al cliente.
          </p>

          <div class="notif-regla" *ngFor="let regla of reglas">
            <div class="notif-regla__head">
              <label class="config-checkbox">
                <input type="checkbox" [(ngModel)]="regla.valor.habilitada" />
                <strong>{{ regla.titulo }}</strong>
              </label>
              <small>{{ regla.descripcion }}</small>
            </div>

            <div class="notif-regla__grid">
              <div>
                <label>Canal</label>
                <select class="select-moderno" [(ngModel)]="regla.valor.canal">
                  <option *ngFor="let canal of canales" [ngValue]="canal">{{ canal }}</option>
                </select>
              </div>
              <div *ngIf="regla.conParametro">
                <label>{{ regla.etiquetaParametro }}</label>
                <select class="select-moderno" [(ngModel)]="regla.valor.parametro">
                  <option *ngFor="let d of opcionesParametro(regla)" [ngValue]="d">{{ d }} días</option>
                </select>
              </div>
            </div>

            <label>Mensaje profesional (no editable)</label>
            <div class="notif-mensaje">
              <ng-container *ngFor="let parte of partesMensaje(regla.valor.mensaje)">
                <span class="notif-mensaje__variable" *ngIf="parte.variable" [title]="parte.etiqueta">
                  <span class="material-symbols-outlined">lock</span>{{ parte.texto }}
                </span>
                <span *ngIf="!parte.variable">{{ parte.texto }}</span>
              </ng-container>
            </div>
            <small>Los datos marcados con candado ({{ regla.variables }}) se completan automáticamente y no se pueden modificar.</small>
          </div>

          <div class="config-actions">
            <button type="button" class="btn-save" (click)="guardarNotificaciones()">
              <span class="material-symbols-outlined">save</span>
              Guardar notificaciones
            </button>
            <button type="button" class="btn-light" (click)="restablecerNotificaciones()">
              <span class="material-symbols-outlined">restart_alt</span>
              Restablecer
            </button>
            <app-aviso [(texto)]="mensajeNotificaciones" [error]="mensajeNotificacionesError"></app-aviso>
          </div>
        </div>
      </div>

      <div class="page-actions" style="justify-content: flex-end; margin-top: 6px;">
        <button type="button" class="btn-solid btn-solid--red" routerLink="/dashboard">Cerrar</button>
      </div>
    </div>
  `,
  styles: [`
    .config-page { display: flex; flex-direction: column; gap: 18px; padding: 24px; }
    .config-card {
      max-width: 560px;
      background: var(--f-ffffff, #fff);
      border: 1px solid var(--b-e2e8f0, #e2e8f0);
      border-radius: 12px;
      box-shadow: 0 2px 12px rgba(15,23,42,.06);
    }
    .config-card--notif { max-width: 820px; }
    .config-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 20px;
      background: var(--f-f8fafc, #f8fafc);
      border-bottom: 1px solid var(--b-e2e8f0, #e2e8f0);
      border-radius: 12px 12px 0 0;
    }
    .config-header .material-symbols-outlined { color: var(--t-00685f, #00685f); font-size: 26px; }
    .config-header h2 { margin: 0; font: 600 17px 'Inter', sans-serif; color: var(--t-1e293b, #1e293b); }
    .config-header p { margin: 2px 0 0; font: 500 12px 'Inter', sans-serif; color: #94a3b8; }
    .config-body { display: flex; flex-direction: column; gap: 8px; padding: 20px; }
    .config-body label { font: 600 13px 'Inter', sans-serif; color: var(--t-334155, #334155); }
    .config-body small { font: 400 11px 'Inter', sans-serif; color: #94a3b8; }
    .config-body input, .config-body select, .config-body textarea {
      width: 100%;
      min-height: 38px;
      padding: 0 12px;
      border: 1px solid var(--b-e2e8f0, #e2e8f0);
      border-radius: 9px;
      background: var(--f-ffffff, #fff);
      font: 600 13px 'Inter', sans-serif;
      color: var(--t-191c1e, #191c1e);
      outline: none;
    }
    .config-body textarea { padding: 9px 12px; resize: vertical; font-weight: 400; }
    .config-body input:focus, .config-body select:focus, .config-body textarea:focus {
      border-color: var(--b-00685f, #00685f);
      box-shadow: 0 0 0 2px rgba(0,104,95,.15);
    }
    .config-intro { margin: 0 0 6px; font: 400 12px 'Inter', sans-serif; color: var(--t-64748b, #64748b); }

    // ── Logo de la empresa contratante ────────────────────────
    .logo-input { display: none; }
    .logo-preview {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 92px;
      margin: 4px 0 6px;
      padding: 12px;
      border: 1px dashed var(--b-cbd5e1, #cbd5e1);
      border-radius: 10px;
      background: var(--f-f8fafc, #f8fafc);

      img { max-width: 100%; max-height: 70px; object-fit: contain; }
      .material-symbols-outlined { font-size: 38px; color: #94a3b8; }
    }
    .logo-actions { flex-wrap: wrap; }
    .nombre-empresa {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid var(--b-e2e8f0, #e2e8f0);

      label { font: 600 13px 'Inter', sans-serif; color: var(--t-334155, #334155); }
      input {
        max-width: 360px;
        padding: 9px 12px;
        border: 1px solid var(--b-cbd5e1, #cbd5e1);
        border-radius: 8px;
        font: 400 14px 'Inter', sans-serif;
        color: var(--t-191c1e, #191c1e);
        &:focus { outline: none; border-color: var(--b-00685f, #00685f); box-shadow: 0 0 0 3px rgba(0, 104, 95, .12); }
      }
    }
    .btn-danger {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 16px;
      border: none;
      border-radius: 8px;
      background: #c62828;
      color: #fff;
      font: 600 14px 'Inter', sans-serif;
      cursor: pointer;
      .material-symbols-outlined { font-size: 18px; }
      &:hover { opacity: .9; }
    }
    button:disabled { opacity: .5; cursor: not-allowed; }

    // ── Desplegables modernos y profesionales de Configuración ─
    .config-card select.select-moderno {
      min-height: 44px !important;
      padding: 11px 42px 11px 14px !important;
      border: 1px solid var(--b-cbdedb, #cbdedb) !important;
      border-radius: 11px !important;
      background-color: var(--f-ffffff, #fff) !important;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='%2300685f' stroke-width='2.3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") !important;
      background-repeat: no-repeat !important;
      background-position: right 14px center !important;
      background-size: 18px !important;
      box-shadow: 0 2px 6px rgba(15, 23, 42, .05) !important;
      color: var(--t-163b37, #163b37) !important;
      font: 600 13px 'Inter', sans-serif !important;
      transition: border-color .18s, box-shadow .18s, background-color .18s, transform .18s !important;

      &:hover {
        border-color: #7fb8b0 !important;
        background-color: var(--f-fbfffe, #fbfffe) !important;
        box-shadow: 0 4px 12px rgba(0, 104, 95, .10) !important;
        transform: translateY(-1px) !important;
      }

      &:focus {
        border-color: var(--b-00685f, #00685f) !important;
        box-shadow: 0 0 0 3px rgba(0, 104, 95, .14), 0 4px 12px rgba(0, 104, 95, .10) !important;
      }

      // Estado abierto: el field se resalta y la flecha rota hacia arriba.
      &:open {
        border-color: var(--b-00685f, #00685f) !important;
        background-color: var(--f-f6fcfa, #f6fcfa) !important;
        box-shadow: 0 0 0 3px rgba(0, 104, 95, .14), 0 8px 20px rgba(0, 104, 95, .14) !important;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='%2300685f' stroke-width='2.3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m18 15-6-6-6 6'/%3E%3C/svg%3E") !important;
      }

      option {
        padding: 10px 14px !important;
        background: var(--f-ffffff, #ffffff) !important;
        color: var(--t-163b37, #163b37) !important;
        font: 600 13px 'Inter', sans-serif !important;
      }

      option:checked,
      option:hover {
        background: var(--f-e6f4f3, #e6f4f3) !important;
        color: var(--t-00685f, #00685f) !important;
      }
    }

    .config-select-frame {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 14px 16px;
      border: 1px solid rgba(0, 104, 95, .20);
      border-radius: 14px;
      background: linear-gradient(135deg, var(--f-f6fcfa, #f6fcfa) 0%, var(--f-ffffff, #ffffff) 70%);
      box-shadow: 0 2px 10px rgba(15, 23, 42, .05);
      transition: border-color .18s, box-shadow .18s;

      &:hover { border-color: rgba(0, 104, 95, .38); box-shadow: 0 6px 18px rgba(0, 104, 95, .10); }
      &:focus-within { border-color: var(--b-00685f, #00685f); box-shadow: 0 0 0 3px rgba(0, 104, 95, .12), 0 6px 18px rgba(0, 104, 95, .10); }

      select { width: 100% !important; }

      small { color: var(--t-64748b, #64748b); font: 500 11px/1.5 'Inter', sans-serif; }
    }

    .config-select-frame__head {
      display: flex;
      align-items: center;
      gap: 8px;

      label { margin: 0; color: var(--t-163b37, #163b37); font: 700 12px 'Inter', sans-serif; }
      > .material-symbols-outlined { font-size: 20px; color: var(--t-00685f, #00685f); }
    }

    .config-select-frame__badge {
      margin-left: auto;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(0, 104, 95, .10);
      color: var(--t-00685f, #00685f);
      font: 700 11px 'Inter', sans-serif;
      white-space: nowrap;
    }

    .notif-regla {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 14px;
      border: 1px solid var(--b-e2e8f0, #e2e8f0);
      border-radius: 10px;
      background: var(--f-f8fafc, #f8fafc);
    }
    .notif-mensaje {
      display: block;
      padding: 10px 12px;
      border: 1px solid var(--b-e2e8f0, #e2e8f0);
      border-radius: 9px;
      background: var(--f-f8fafc, #f8fafc);
      color: var(--t-334155, #334155);
      font: 500 12px/1.6 'Inter', sans-serif;
      user-select: none;
    }

    .notif-mensaje__variable {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      margin: 0 2px;
      padding: 1px 7px;
      border: 1px solid var(--b-c7d2fe, #c7d2fe);
      border-radius: 6px;
      background: var(--f-eef2ff, #eef2ff);
      color: var(--t-4338ca, #4338ca);
      font: 700 11px 'Inter', sans-serif;
      white-space: nowrap;
      cursor: default;

      .material-symbols-outlined { font-size: 12px; }
    }

    .notif-regla__head { display: flex; flex-direction: column; gap: 4px; }
    .notif-regla__head strong { font: 600 13px 'Inter', sans-serif; color: var(--t-334155, #334155); }
    .notif-regla__grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .notif-regla__grid > div { display: flex; flex-direction: column; gap: 6px; }
    .notif-regla__grid label { font: 600 12px 'Inter', sans-serif; color: var(--t-475569, #475569); }
    .config-prefix { position: relative; }
    .config-prefix span {
      position: absolute;
      left: 12px;
      top: 50%;
      transform: translateY(-50%);
      font: 600 13px 'Inter', sans-serif;
      color: var(--t-64748b, #64748b);
    }
    .config-prefix input { padding-left: 28px !important; }
    .config-prefix input:disabled { background: var(--f-f1f5f9, #f1f5f9); color: #94a3b8; }
    .config-checkbox {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      cursor: pointer;
    }
    .config-checkbox input { width: 16px; min-height: auto; height: 16px; accent-color: #00685f; }
    .config-actions { display: flex; align-items: center; gap: 14px; margin-top: 12px; }
    .btn-save {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 20px;
      border: none;
      border-radius: 8px;
      background: #00685f;
      color: #fff;
      font: 600 14px 'Inter', sans-serif;
      cursor: pointer;
    }
    .btn-save .material-symbols-outlined { font-size: 18px; }
    .btn-save:hover { opacity: .88; }
    .btn-light {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 16px;
      border: 1px solid var(--b-cbd5e1, #cbd5e1);
      border-radius: 8px;
      background: var(--f-ffffff, #fff);
      color: var(--t-475569, #475569);
      font: 600 14px 'Inter', sans-serif;
      cursor: pointer;
    }
    .btn-light .material-symbols-outlined { font-size: 18px; }
    .btn-light:hover { background: var(--f-f1f5f9, #f1f5f9); }

    .config-costos-minimos {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--b-e2e8f0, #e2e8f0);
      display: flex;
      flex-direction: column;
      gap: 6px;

      > label { font: 700 13px 'Inter', sans-serif; color: var(--t-334155, #334155); }
      > small { color: var(--t-64748b, #64748b); font: 500 11px/1.5 'Inter', sans-serif; }
    }
    .config-costos-minimos__grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 10px;
      margin-top: 4px;
    }
    .config-costo-minimo {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 10px;
      border: 1px solid var(--b-dbe4e8, #dbe4e8);
      border-radius: 10px;
      background: var(--f-f8fafc, #f8fafc);
    }
    .config-costo-minimo__equipo {
      font: 700 12px 'Inter', sans-serif;
      color: var(--t-00685f, #00685f);
    }
    .config-costo-minimo__modo {
      margin-top: 4px;
      font: 600 11px 'Inter', sans-serif;
      color: var(--t-64748b, #64748b);
    }
    .config-costo-minimo .config-prefix {
      margin: 0;
      max-width: 100%;
    }
  `]
})
export class ConfiguracionComponent implements OnInit {
  diasSeleccionados: number[] = [];
  diasPorDefecto = 30;
  costoTexto = '';
  costoMinimoTexto = '';
  costoMinimoPresupuestoTexto = '';
  costosMinimosPorEquipo: Record<string, string> = {};
  costosMinimosPorEquipoPresupuesto: Record<string, string> = {};
  valorPresupuestoPorEquipo: Record<string, string> = {};
  recargoUrgenciaTipo: 'porcentaje' | 'importeFijo' = 'porcentaje';
  recargoUrgenciaValorTexto = '';

  /** Tipos de equipo disponibles para configurar su costo mínimo. */
  get tiposEquipoConfigurables(): string[] {
    return this.tiposEquipoService.getAll();
  }
  sinCostoPresupuesto = false;
  opcionCobrarCargaDirecta = false;
  mensaje = '';
  mensajeError = false;

  logoActual: LogoEmpresa | null = null;
  logoPendiente: LogoEmpresa | null = null;
  logoMensaje = '';
  logoError = false;

  nombreEmpresa = '';
  nombreEmpresaGuardado = '';
  nombreMensaje = '';
  nombreError = false;

  canales: CanalNotificacion[] = ['Interno', 'WhatsApp', 'Email', 'Llamada'];
  reglas: ReglaConfigurable[] = [];
  mensajeNotificaciones = '';
  mensajeNotificacionesError = false;

  politicaGarantia = '';
  politicaGarantiaMensaje = '';
  politicaCompraventa = '';
  politicaCompraventaMensaje = '';
  empresaCompraventa: DatosEmpresaCompraventa = { razonSocial: '', cuit: '', contacto: '', telefono: '', email: '', domicilio: '' };
  empresaMensaje = '';

  permitirTecnicosRecibir = false;
  mensajeRecepcion = '';

  pedirCambioInicial = false;
  mensajeSeguridad = '';

  constructor(
    private readonly configService: ConfiguracionPresupuestoService,
    private readonly notificacionesService: ConfiguracionNotificacionesService,
    private readonly logoService: LogoEmpresaService,
    private readonly nombreEmpresaService: NombreEmpresaService,
    private readonly desarrolloService: HorasDesarrolloService,
    private readonly politicaGarantiaService: PoliticaGarantiaService,
    private readonly configuracionCompraventaService: ConfiguracionCompraventaService,
    private readonly configuracionRecepcionService: ConfiguracionRecepcionService,
    private readonly configuracionSeguridadService: ConfiguracionSeguridadService,
    private readonly tiposEquipoService: TiposEquipoService
  ) {}

  ngOnInit(): void {
    this.logoActual = this.logoService.get();
    this.logoPendiente = null;
    this.logoMensaje = '';
    this.logoError = false;

    this.nombreEmpresaGuardado = this.nombreEmpresaService.get();
    this.nombreEmpresa = this.nombreEmpresaGuardado;
    this.nombreMensaje = '';
    this.nombreError = false;

    const config = this.configService.get();
    this.diasSeleccionados = [config.diasPorDefecto];
    this.diasPorDefecto = config.diasPorDefecto;
    this.sinCostoPresupuesto = config.sinCostoPresupuesto;
    this.opcionCobrarCargaDirecta = config.opcionCobrarCargaDirecta;
    this.costoTexto = formatearImporte(config.costoPresupuesto);
    this.costoMinimoTexto = config.costoMinimoReparacion > 0
      ? formatearImporte(config.costoMinimoReparacion)
      : '';
    this.costoMinimoPresupuestoTexto = config.costoMinimoPresupuesto > 0
      ? formatearImporte(config.costoMinimoPresupuesto)
      : '';
    this.recargoUrgenciaTipo = config.recargoUrgenciaTipo ?? 'porcentaje';
    this.recargoUrgenciaValorTexto = config.recargoUrgenciaValor > 0
      ? formatearImporte(config.recargoUrgenciaValor)
      : '';
    this.costosMinimosPorEquipo = {};
    this.costosMinimosPorEquipoPresupuesto = {};
    this.valorPresupuestoPorEquipo = {};
    this.tiposEquipoConfigurables.forEach(equipo => {
      const minimo = config.costoMinimoPorEquipo?.[equipo] ?? 0;
      this.costosMinimosPorEquipo[equipo] = minimo > 0 ? formatearImporte(minimo) : '';
      const minimoPresupuesto = config.costoMinimoPorEquipoPresupuesto?.[equipo] ?? 0;
      this.costosMinimosPorEquipoPresupuesto[equipo] = minimoPresupuesto > 0 ? formatearImporte(minimoPresupuesto) : '';
      const valorPresupuesto = config.valorPresupuestoPorEquipo?.[equipo] ?? 0;
      this.valorPresupuestoPorEquipo[equipo] = valorPresupuesto > 0 ? formatearImporte(valorPresupuesto) : '';
    });

    this.cargarReglasNotificaciones(this.notificacionesService.get());

    this.politicaGarantia = this.politicaGarantiaService.getPolitica();
    this.politicaGarantiaMensaje = '';
    this.politicaCompraventa = this.configuracionCompraventaService.get().politica;
    this.politicaCompraventaMensaje = '';
    this.empresaCompraventa = { ...this.configuracionCompraventaService.get().empresa };
    this.empresaMensaje = '';

    this.permitirTecnicosRecibir = this.configuracionRecepcionService.get().permitirTecnicosRecibir;
    this.mensajeRecepcion = '';
    this.pedirCambioInicial = this.configuracionSeguridadService.pedirCambioInicial();
  }

  async guardarSeguridad(): Promise<void> {
    await this.configuracionSeguridadService.guardar(this.pedirCambioInicial);
    this.mensajeSeguridad = this.pedirCambioInicial
      ? 'Se va a pedir una contraseña propia en el primer ingreso.'
      : 'Ya no se pide cambiar la contraseña en el primer ingreso.';
  }

  async guardarConfiguracionRecepcion(): Promise<void> {
    await this.configuracionRecepcionService.guardar(this.permitirTecnicosRecibir);
    this.mensajeRecepcion = this.permitirTecnicosRecibir
      ? 'Los técnicos activos ya pueden recibir equipos.'
      : 'Solo el personal de mostrador puede recibir equipos.';
  }

  async guardarPoliticaGarantia(): Promise<void> {
    await this.politicaGarantiaService.setPolitica(this.politicaGarantia);
    this.politicaGarantiaMensaje = 'Política de garantía guardada.';
  }

  async restablecerPoliticaGarantia(): Promise<void> {
    await this.politicaGarantiaService.restablecer();
    this.politicaGarantia = this.politicaGarantiaService.getPolitica();
    this.politicaGarantiaMensaje = 'Política restablecida.';
  }

  async guardarPoliticaCompraventa(): Promise<void> {
    await this.configuracionCompraventaService.guardar(this.politicaCompraventa);
    this.politicaCompraventa = this.configuracionCompraventaService.get().politica;
    this.politicaCompraventaMensaje = 'Política de compra-venta guardada.';
  }

  async restablecerPoliticaCompraventa(): Promise<void> {
    await this.configuracionCompraventaService.guardar('');
    this.politicaCompraventa = this.configuracionCompraventaService.get().politica;
    this.politicaCompraventaMensaje = 'Política de compra-venta restablecida.';
  }

  async guardarDatosEmpresa(): Promise<void> {
    await this.configuracionCompraventaService.guardar(this.politicaCompraventa, this.empresaCompraventa);
    this.empresaCompraventa = { ...this.configuracionCompraventaService.get().empresa };
    this.empresaMensaje = 'Datos de la empresa guardados. Se cargarán automáticamente en remitos y notas de crédito.';
  }

  private cargarReglasNotificaciones(config: ConfiguracionNotificaciones): void {
    this.reglas = [
      {
        clave: 'avisoCliente', titulo: 'Avisos al cliente',
        descripcion: 'Mensaje general para contactar al cliente sobre su equipo.',
        valor: config.avisoCliente, conParametro: false, etiquetaParametro: '',
        variables: '{cliente}, {equipo}, {nro}'
      },
      {
        clave: 'envioPresupuesto', titulo: 'Envío de presupuesto',
        descripcion: 'Ordenes en estado Presupuestada y presupuestos pendientes de respuesta.',
        valor: config.envioPresupuesto, conParametro: false, etiquetaParametro: '',
        variables: '{cliente}, {equipo}, {nro}'
      },
      {
        clave: 'equipoListo', titulo: 'Equipo listo para entregar',
        descripcion: 'Avisa cuando la orden pasa a “Lista para entregar”.',
        valor: config.equipoListo, conParametro: false, etiquetaParametro: '',
        variables: '{cliente}, {equipo}, {nro}'
      },
      {
        clave: 'recordatorioRetiro', titulo: 'Recordatorio de retiro',
        descripcion: 'Equipos listos que siguen sin retirarse.',
        valor: config.recordatorioRetiro, conParametro: true, etiquetaParametro: 'Días mínimos',
        variables: '{cliente}, {equipo}, {dias}, {nro}'
      },
      {
        clave: 'presupuestoVencido', titulo: 'Presupuesto vencido',
        descripcion: 'Presupuestos pendientes cuya validez superó los días configurados.',
        valor: config.presupuestoVencido, conParametro: true, etiquetaParametro: 'Días de validez',
        variables: '{cliente}, {equipo}, {dias}, {nro}'
      },
      {
        clave: 'ordenUrgente', titulo: 'Orden urgente',
        descripcion: 'Ordenes activas marcadas como urgentes.',
        valor: config.ordenUrgente, conParametro: false, etiquetaParametro: '',
        variables: '{cliente}, {equipo}, {nro}'
      }
    ];

    // Los textos son fijos y profesionales: los datos importantes no se editan.
    this.reglas.forEach(regla => {
      regla.valor = {
        ...regla.valor,
        mensaje: MENSAJES_PROFESIONALES[regla.clave]
      };
    });
  }

  /** Separa el texto de los datos automáticos para mostrarlos con candado. */
  partesMensaje(mensaje: string): { texto: string; variable: boolean; etiqueta: string }[] {
    const etiquetas: Record<string, string> = {
      '{cliente}': 'Nombre del cliente (automático)',
      '{equipo}': 'Equipo (automático)',
      '{nro}': 'Número de orden (automático)',
      '{dias}': 'Días (automático)'
    };
    return String(mensaje ?? '')
      .split(/(\{\w+\})/g)
      .filter(parte => !!parte)
      .map(parte => ({
        texto: parte,
        variable: parte.startsWith('{') && parte.endsWith('}'),
        etiqueta: etiquetas[parte] ?? 'Dato automático'
      }));
  }

  get dias(): number[] {
    return [...this.diasSeleccionados].sort((a, b) => a - b);
  }

  /** Valores sugeridos + el día configurado. */
  get opcionesDias(): number[] {
    const sugeridos = [7, 15, 30, 45, 60, 90];
    return Array.from(new Set([...sugeridos, ...this.diasSeleccionados]))
      .sort((a, b) => a - b);
  }

  /** Un único desplegable define el día disponible y el día por defecto. */
  onDiaUnicoChange(dia: number): void {
    if (!Number.isInteger(dia) || dia <= 0) return;
    this.diasSeleccionados = [dia];
    this.diasPorDefecto = dia;
  }

  /** Opciones del parámetro de días en los recordatorios. */
  opcionesParametro(regla: ReglaConfigurable): number[] {
    const actual = Number(regla.valor.parametro ?? 30);
    return Array.from(new Set([
      1, 2, 3, 5, 7, 10, 15, 20, 30, 45, 60, 90,
      actual,
      ...this.dias
    ])).filter(v => Number.isInteger(v) && v > 0).sort((a, b) => a - b);
  }

  /** Convierte el mapa de textos del valor del presupuesto por equipo a números para guardar. */
  private valorPresupuestoPorEquipoNumeros(): Record<string, number> {
    const resultado: Record<string, number> = {};
    Object.entries(this.valorPresupuestoPorEquipo).forEach(([equipo, texto]) => {
      const numero = normalizarImporte(String(texto ?? ''));
      if (numero !== null && numero > 0) resultado[equipo] = numero;
    });
    return resultado;
  }

  onCostoInput(): void {
    this.costoTexto = formatearImporte(normalizarImporte(this.costoTexto));
  }

  onSinCostoChange(): void {
    this.mensaje = '';
    this.mensajeError = false;
  }

  /** La carga del logo es una prestación de la licencia final. */
  get licenciaFinal(): boolean {
    return this.desarrolloService.getLicencia().modalidad === 'final';
  }

  get logoVistaPrevia(): string | null {
    return this.logoPendiente?.dataUrl ?? this.logoActual?.dataUrl ?? null;
  }

  async onLogoSeleccionado(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    input.value = '';
    if (!archivo) return;

    this.logoMensaje = '';
    this.logoError = false;
    try {
      this.logoPendiente = await this.logoService.prepararArchivo(archivo);
      this.logoMensaje = `${archivo.name} listo para guardar.`;
    } catch (error) {
      this.logoPendiente = null;
      this.logoMensaje = error instanceof Error ? error.message : 'No se pudo leer la imagen del logo.';
      this.logoError = true;
    }
  }

  async guardarLogo(): Promise<void> {
    if (!this.logoPendiente) return;
    try {
      this.logoActual = await this.logoService.guardar(this.logoPendiente);
      this.logoPendiente = null;
      this.logoMensaje = 'Logo guardado correctamente.';
      this.logoError = false;
    } catch (error) {
      this.logoMensaje = error instanceof Error ? error.message : 'No se pudo guardar el logo.';
      this.logoError = true;
    }
  }

  async quitarLogo(): Promise<void> {
    await this.logoService.quitar();
    this.logoActual = null;
    this.logoPendiente = null;
    this.logoMensaje = 'Logo quitado.';
    this.logoError = false;
  }

  async guardarNombreEmpresa(): Promise<void> {
    try {
      this.nombreEmpresaGuardado = await this.nombreEmpresaService.guardar(this.nombreEmpresa);
      this.nombreEmpresa = this.nombreEmpresaGuardado;
      this.nombreMensaje = 'Nombre de la empresa guardado.';
      this.nombreError = false;
    } catch (error) {
      this.nombreMensaje = error instanceof Error ? error.message : 'No se pudo guardar el nombre de la empresa.';
      this.nombreError = true;
    }
  }

  async quitarNombreEmpresa(): Promise<void> {
    await this.nombreEmpresaService.quitar();
    this.nombreEmpresa = '';
    this.nombreEmpresaGuardado = '';
    this.nombreMensaje = 'Nombre de la empresa quitado.';
    this.nombreError = false;
  }

  async guardar(): Promise<void> {
    this.mensaje = '';
    this.mensajeError = false;
    if (!this.dias.length) {
      this.mensaje = 'Ingresá al menos una cantidad de días.';
      this.mensajeError = true;
      return;
    }
    // El valor se guarda siempre que se haya cargado, aunque la modalidad por defecto sea "sin costo".
    const costo = normalizarImporte(this.costoTexto);
    if (costo !== null && costo < 0) {
      this.mensaje = 'El costo del presupuesto no puede ser negativo.';
      this.mensajeError = true;
      return;
    }
    if (!this.sinCostoPresupuesto && (costo === null || costo <= 0)) {
      this.mensaje = 'Configurá el costo del presupuesto o marcá “Presupuesto sin costo por defecto”.';
      this.mensajeError = true;
      return;
    }
    const minimosPorEquipo: Record<string, number> = {};
    Object.entries(this.costosMinimosPorEquipo).forEach(([equipo, texto]) => {
      const valor = normalizarImporte(texto) ?? 0;
      if (valor < 0) {
        this.mensaje = `El costo mínimo de Carga directa de ${equipo} no puede ser negativo.`;
        this.mensajeError = true;
      } else if (valor > 0) {
        minimosPorEquipo[equipo] = valor;
      }
    });
    const minimosPorEquipoPresupuesto: Record<string, number> = {};
    Object.entries(this.costosMinimosPorEquipoPresupuesto).forEach(([equipo, texto]) => {
      const valor = normalizarImporte(texto) ?? 0;
      if (valor < 0) {
        this.mensaje = `El costo mínimo de Presupuesto de ${equipo} no puede ser negativo.`;
        this.mensajeError = true;
      } else if (valor > 0) {
        minimosPorEquipoPresupuesto[equipo] = valor;
      }
    });
    if (this.mensajeError) return;

    const minimo = normalizarImporte(this.costoMinimoTexto) ?? 0;
    if (minimo < 0) {
      this.mensaje = 'El costo mínimo de Carga directa no puede ser negativo.';
      this.mensajeError = true;
      return;
    }
    const minimoPresupuesto = normalizarImporte(this.costoMinimoPresupuestoTexto) ?? 0;
    if (minimoPresupuesto < 0) {
      this.mensaje = 'El costo mínimo de Presupuesto no puede ser negativo.';
      this.mensajeError = true;
      return;
    }
    const recargoUrgenciaValor = normalizarImporte(this.recargoUrgenciaValorTexto) ?? 0;
    if (recargoUrgenciaValor < 0) {
      this.mensaje = 'El recargo por urgencia no puede ser negativo.';
      this.mensajeError = true;
      return;
    }

    const config = await this.configService.guardar(
      this.dias,
      this.diasPorDefecto,
      costo,
      this.sinCostoPresupuesto,
      this.opcionCobrarCargaDirecta,
      minimo,
      minimosPorEquipo,
      minimoPresupuesto,
      minimosPorEquipoPresupuesto,
      this.valorPresupuestoPorEquipoNumeros(),
      this.recargoUrgenciaTipo,
      recargoUrgenciaValor
    );
    this.diasSeleccionados = [config.diasPorDefecto];
    this.diasPorDefecto = config.diasPorDefecto;
    this.costoTexto = formatearImporte(config.costoPresupuesto);
    this.costoMinimoTexto = config.costoMinimoReparacion > 0
      ? formatearImporte(config.costoMinimoReparacion)
      : '';
    this.costoMinimoPresupuestoTexto = config.costoMinimoPresupuesto > 0
      ? formatearImporte(config.costoMinimoPresupuesto)
      : '';
    this.recargoUrgenciaTipo = config.recargoUrgenciaTipo ?? 'porcentaje';
    this.recargoUrgenciaValorTexto = config.recargoUrgenciaValor > 0
      ? formatearImporte(config.recargoUrgenciaValor)
      : '';
    this.tiposEquipoConfigurables.forEach(equipo => {
      const minimo = config.costoMinimoPorEquipo?.[equipo] ?? 0;
      this.costosMinimosPorEquipo[equipo] = minimo > 0 ? formatearImporte(minimo) : '';
      const minimoPresupuesto = config.costoMinimoPorEquipoPresupuesto?.[equipo] ?? 0;
      this.costosMinimosPorEquipoPresupuesto[equipo] = minimoPresupuesto > 0 ? formatearImporte(minimoPresupuesto) : '';
    });
    this.sinCostoPresupuesto = config.sinCostoPresupuesto;
    this.opcionCobrarCargaDirecta = config.opcionCobrarCargaDirecta;
    this.mensaje = 'Configuración guardada correctamente.';
    this.mensajeError = false;
  }

  async guardarNotificaciones(): Promise<void> {
    const config = {} as ConfiguracionNotificaciones;
    this.reglas.forEach(regla => { config[regla.clave] = regla.valor; });
    const guardado = await this.notificacionesService.guardar(config);
    this.cargarReglasNotificaciones(guardado);
    this.mensajeNotificaciones = 'Notificaciones guardadas correctamente.';
    this.mensajeNotificacionesError = false;
  }

  async restablecerNotificaciones(): Promise<void> {
    const config = await this.notificacionesService.restablecer();
    this.cargarReglasNotificaciones(config);
    this.mensajeNotificaciones = 'Valores de notificaciones restablecidos.';
    this.mensajeNotificacionesError = false;
  }
}
