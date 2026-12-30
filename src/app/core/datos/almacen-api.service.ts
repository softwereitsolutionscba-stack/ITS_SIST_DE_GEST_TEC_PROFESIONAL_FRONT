import { HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';

import type {
  ActualizacionSistema, AreaTrabajo, Comunicacion, NotificacionComunicacion, ResponsableArea
} from '../../modules/avisos-reportes/avisos-reportes.model';
import type { LicenciaDesarrollo, RegistroHoraDesarrollo } from '../../modules/control-interno/hora-desarrollo.model';
import type { Usuario } from '../../modules/usuarios/usuario.model';
import { AuthService } from '../services/auth.service';
import { Almacen, CatalogoEquipos, ClaveConfiguracion, FirmaGuardada, Recurso, RECURSOS } from './almacen';
import { SIN_AVISO } from './api.interceptor';
import { ApiService, ErrorApi } from './api.service';

export interface DatosMesa {
  comunicaciones: Comunicacion[];
  notificaciones: NotificacionComunicacion[];
  areas: AreaTrabajo[];
  responsables: ResponsableArea[];
  actualizaciones: ActualizacionSistema[];
}

/** Respuesta de `GET /api/datos`: todo lo que el usuario puede ver. */
export interface DatosSistema extends Record<Recurso, { id: number }[]> {
  usuario: Usuario;
  /** Cambia cada vez que alguien guarda algo. */
  version: number;
  /** La contraseña la puso otra persona y Configuración pide elegir una propia. */
  debeCambiarContrasena?: boolean;
  usuarios: Usuario[];
  especialidades: string[];
  catalogo: CatalogoEquipos;
  tiposEquipo: string[];
  configuracion: Partial<Record<ClaveConfiguracion, unknown>>;
  firmas: FirmaGuardada[];
  mesa: DatosMesa;
  horas: RegistroHoraDesarrollo[];
  licencia?: LicenciaDesarrollo;
}

const VACIO = (): DatosSistema => ({
  usuario: null!, version: 0, usuarios: [], clientes: [], tecnicos: [], ordenes: [], presupuestos: [], notasCredito: [], remitos: [],
  especialidades: [], catalogo: {}, tiposEquipo: [], configuracion: {}, firmas: [],
  mesa: { comunicaciones: [], notificaciones: [], areas: [], responsables: [], actualizaciones: [] }, horas: [],
});

/** Al navegar se vuelven a pedir los datos si la copia tiene más de este tiempo. */
const VIGENCIA_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class AlmacenApi extends Almacen {
  /** Última copia recibida. Solo la modifican los servicios de datos, tras confirmar el servidor. */
  datos: DatosSistema = VACIO();
  private cargadoEn = 0;
  private escrituras = 0;
  private cargaEnCurso?: Promise<void>;

  constructor(readonly api: ApiService, private readonly auth: AuthService) {
    super();
  }

  /** Garantiza datos recientes. Si falla el refresco, se sigue con la copia anterior. */
  async asegurarDatos(): Promise<void> {
    const cargado = this.cargadoEn > 0 && this.datos.usuario?.id === this.auth.getCurrentUserId();
    if (cargado && Date.now() - this.cargadoEn < VIGENCIA_MS) return;
    try {
      await this.cargar();
    } catch (error) {
      if (!cargado || !this.auth.isLoggedIn()) throw error;
    }
  }

  cargar(sinAviso = false): Promise<void> {
    return this.cargaEnCurso ??= this.pedirDatos(sinAviso).finally(() => this.cargaEnCurso = undefined);
  }

  refrescar(): Promise<void> {
    return this.cargar(true);
  }

  /** Devuelve si había algo distinto: lo que guardó esta misma pantalla ya estaba en la copia. */
  async actualizarSinAviso(): Promise<boolean> {
    const copia = () => JSON.stringify({ ...this.datos, version: 0 });
    const antes = copia();
    await this.refrescar();
    return copia() !== antes;
  }

  private async pedirDatos(sinAviso: boolean): Promise<void> {
    for (;;) {
      const antes = this.escrituras;
      const token = this.auth.getToken();
      const datos = await this.api.get<DatosSistema>('/datos', new HttpContext().set(SIN_AVISO, sinAviso));
      // La sesión cambió mientras se cargaba: estos datos son de otro usuario.
      if (token !== this.auth.getToken()) {
        if (!this.auth.isLoggedIn()) throw new ErrorApi('La sesión terminó.', 401);
        continue;
      }
      // Si se guardó algo mientras tanto, la respuesta puede ser anterior a ese cambio.
      if (antes !== this.escrituras) continue;
      this.datos = datos;
      this.cargadoEn = Date.now();
      const u = datos.usuario;
      this.auth.setSession(u.nombre, u.rol, u.id, u.tecnicoId, u.permisos);
      return;
    }
  }

  /** Ejecuta un guardado y refleja su resultado en la copia local. */
  async escribir<T>(pedido: Promise<T>, aplicar?: (resultado: T) => void): Promise<T> {
    this.escrituras++;
    try {
      const resultado = await pedido;
      aplicar?.(resultado);
      return structuredClone(resultado);
    } finally {
      this.escrituras++;
    }
  }

  lista<T>(recurso: Recurso): T[] {
    return structuredClone(this.datos[recurso]) as T[];
  }

  crear<T>(recurso: Recurso, datos: object): Promise<T> {
    return this.escribir(this.api.post<T>(RECURSOS[recurso], datos), nuevo => this.datos[recurso].push(nuevo as { id: number }));
  }

  actualizar<T>(recurso: Recurso, id: number, cambios: object): Promise<T> {
    return this.escribir(this.api.put<T>(`${RECURSOS[recurso]}/${id}`, cambios), nuevo => this.reemplazar(recurso, id, nuevo));
  }

  registrarPago<T>(ordenId: number, pago: { fecha: string; importe: number; medio: string }): Promise<T> {
    return this.escribir(this.api.post<T>(`/ordenes/${ordenId}/pagos`, pago), orden => this.reemplazar('ordenes', ordenId, orden));
  }

  quitarPago<T>(ordenId: number, pagoId: string): Promise<T> {
    return this.escribir(this.api.delete<T>(`/ordenes/${ordenId}/pagos/${pagoId}`), orden => this.reemplazar('ordenes', ordenId, orden));
  }

  private reemplazar(recurso: Recurso, id: number, nuevo: unknown): void {
    this.datos[recurso] = this.datos[recurso].map(x => x.id === id ? nuevo as { id: number } : x);
  }

  borrar(recurso: Recurso, id: number): Promise<void> {
    return this.escribir(this.api.delete(`${RECURSOS[recurso]}/${id}`), () => {
      this.datos[recurso] = this.datos[recurso].filter(x => x.id !== id);
    });
  }

  /** Lo borrado que todavía se puede recuperar. Solo para administradores. */
  papelera<T>(): Promise<T[]> {
    return this.api.get<T[]>('/papelera');
  }

  /** Al restaurar también vuelven sus vínculos con otros registros: se piden de nuevo todos los datos. */
  async restaurar(id: number): Promise<void> {
    await this.escribir(this.api.post(`/papelera/${id}/restaurar`, {}));
    await this.cargar();
  }

  configuracion<T>(clave: ClaveConfiguracion): T | null {
    return structuredClone(this.datos.configuracion[clave] ?? null) as T | null;
  }

  async guardarConfiguracion(clave: ClaveConfiguracion, valor: unknown): Promise<void> {
    await this.escribir(this.api.put(`/configuracion/${clave}`, { valor }), () => {
      this.datos.configuracion[clave] = structuredClone(valor);
    });
  }

  quitarConfiguracion(clave: ClaveConfiguracion): Promise<void> {
    return this.escribir(this.api.delete(`/configuracion/${clave}`), () => { delete this.datos.configuracion[clave]; });
  }

  catalogo(): CatalogoEquipos {
    return structuredClone(this.datos.catalogo);
  }

  tiposEquipo(): string[] {
    return [...this.datos.tiposEquipo];
  }

  async agregarAlCatalogo(tipo: string, marca = '', modelo = ''): Promise<void> {
    await this.escribir(this.api.post<CatalogoEquipos>('/catalogo', { tipo, marca, modelo }), catalogo => {
      this.datos.catalogo = catalogo;
      if (!marca) this.datos.tiposEquipo.push(tipo);
    });
  }

  especialidades(): string[] {
    return [...this.datos.especialidades];
  }

  async agregarEspecialidad(nombre: string): Promise<void> {
    await this.escribir(this.api.post<string[]>('/tecnicos/especialidades', { nombre }), lista => this.datos.especialidades = lista);
  }

  firmas(): FirmaGuardada[] {
    return structuredClone(this.datos.firmas);
  }
}
