import { Injectable } from '@angular/core';
import { AlmacenApi } from '../../core/datos/almacen-api.service';
import { ErrorApi } from '../../core/datos/api.service';
import {
  ActividadDesarrollo,
  ConfiguracionDesarrollo,
  EstadoHoraDesarrollo,
  LicenciaDesarrollo,
  RegistroHoraDesarrollo,
} from './hora-desarrollo.model';

export interface BorradorHora {
  proyecto: string;
  fecha: string;
  horaInicio: string;
  horaFin?: string;
  modulo: string;
  actividad: ActividadDesarrollo;
  descripcion: string;
  observaciones?: string;
  horas?: number;
  minutos?: number;
  estado?: EstadoHoraDesarrollo;
  cargaHistorica?: boolean;
}

/** Registro de horas, cronómetro y licencia. */
@Injectable({ providedIn: 'root' })
export class HorasDesarrolloService {
  private readonly ruta = '/horas-desarrollo';

  constructor(private readonly almacen: AlmacenApi) {}

  // ── Registros ──────────────────────────────────────────────

  getAll(): RegistroHoraDesarrollo[] {
    return structuredClone(this.almacen.datos.horas)
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  }

  getById(id: string): RegistroHoraDesarrollo | undefined {
    return this.getAll().find(r => r.id === id);
  }

  guardar(registro: RegistroHoraDesarrollo): Promise<RegistroHoraDesarrollo> {
    return this.aplicar(this.almacen.api.put(`${this.ruta}/${encodeURIComponent(registro.id)}`, this.cuerpo(registro)));
  }

  crearRegistro(borrador: BorradorHora): Promise<RegistroHoraDesarrollo> {
    return this.aplicar(this.almacen.api.post(this.ruta, this.cuerpo(borrador)));
  }

  eliminar(id: string): Promise<void> {
    return this.almacen.escribir(this.almacen.api.delete(`${this.ruta}/${encodeURIComponent(id)}`), () => {
      this.almacen.datos.horas = this.almacen.datos.horas.filter(r => r.id !== id);
    });
  }

  // ── Cronómetro ─────────────────────────────────────────────

  getCronometroActivo(): RegistroHoraDesarrollo | undefined {
    return this.getAll().find(r => r.estado === 'En curso' && !r.cargaHistorica);
  }

  /** El servidor impide dos tareas activas a la vez, incluso con doble clic. */
  iniciarCronometro(borrador: BorradorHora): Promise<RegistroHoraDesarrollo> {
    return this.aplicar(this.almacen.api.post(`${this.ruta}/cronometro`, {
      ...this.cuerpo(borrador),
      horaInicio: borrador.horaInicio || this.horaActual(),
      horaFin: ''
    }));
  }

  milisegundosActivos(registro: RegistroHoraDesarrollo): number {
    const acumulado = Number(registro.cronometroAcumuladoMs) || 0;
    if (registro.estado !== 'En curso' || registro.cronometroPausado || !registro.cronometroInicioMs) return acumulado;
    return Math.max(0, acumulado + (Date.now() - registro.cronometroInicioMs));
  }

  pausarCronometro(id: string): Promise<RegistroHoraDesarrollo> {
    return this.aplicar(this.almacen.api.post(`${this.ruta}/${encodeURIComponent(id)}/pausar`));
  }

  reanudarCronometro(id: string): Promise<RegistroHoraDesarrollo> {
    return this.aplicar(this.almacen.api.post(`${this.ruta}/${encodeURIComponent(id)}/reanudar`));
  }

  /** Cierra el cronómetro y deja el registro abierto para revisión manual. */
  finalizarCronometro(id: string): Promise<RegistroHoraDesarrollo> {
    return this.aplicar(this.almacen.api.post(`${this.ruta}/${encodeURIComponent(id)}/finalizar`, { horaFin: this.horaActual() }));
  }

  // ── Configuración ──────────────────────────────────────────

  getConfiguracion(): ConfiguracionDesarrollo {
    const data = this.almacen.configuracion<Partial<ConfiguracionDesarrollo>>('desarrollo') ?? {};
    const valor = Number(data.valorHora);
    return {
      valorHora: Number.isFinite(valor) && valor >= 0 ? valor : 40000,
      moneda: data.moneda?.trim() || 'ARS',
    };
  }

  async guardarConfiguracion(valorHora: number, moneda: string): Promise<ConfiguracionDesarrollo> {
    const config: ConfiguracionDesarrollo = {
      valorHora: Math.max(0, Math.round(Number(valorHora) || 0)),
      moneda: moneda.trim() || 'ARS',
    };
    await this.almacen.guardarConfiguracion('desarrollo', config);
    return config;
  }

  // ── Licencia demo / final ──────────────────────────────────

  getLicencia(): LicenciaDesarrollo {
    // Sin permiso para verla, el servidor no la envía: se trata como demo.
    return structuredClone(this.almacen.datos.licencia)
      ?? { modalidad: 'demo', demoDesde: '', demoHasta: '', activadaEn: null, credencialUsuario: '' };
  }

  async crearCredencial(usuario: string, password: string): Promise<void> {
    if (!usuario.trim() || !password) throw new Error('Ingresá usuario y contraseña.');
    await this.cambiarLicencia('credencial', usuario, password);
  }

  /** Devuelve `false` si el usuario o la contraseña no coinciden. */
  async activarLicencia(usuario: string, password: string): Promise<boolean> {
    try {
      await this.cambiarLicencia('activar', usuario, password);
      return true;
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 400) return false;
      throw error;
    }
  }

  licenciaVigente(): boolean {
    const licencia = this.getLicencia();
    return licencia.modalidad === 'final' || new Date() <= new Date(`${licencia.demoHasta}T23:59:59`);
  }

  // ── Internos ───────────────────────────────────────────────

  private cambiarLicencia(accion: string, usuario: string, password: string): Promise<LicenciaDesarrollo> {
    return this.almacen.escribir(
      this.almacen.api.post<LicenciaDesarrollo>(`${this.ruta}/licencia/${accion}`, { usuario: usuario.trim(), password }),
      licencia => { this.almacen.datos.licencia = licencia; });
  }

  private aplicar(pedido: Promise<RegistroHoraDesarrollo>): Promise<RegistroHoraDesarrollo> {
    return this.almacen.escribir(pedido, registro => {
      this.almacen.datos.horas = [...this.almacen.datos.horas.filter(r => r.id !== registro.id), registro];
    });
  }

  private cuerpo(b: BorradorHora): object {
    return {
      proyecto: b.proyecto,
      fecha: b.fecha,
      horaInicio: b.horaInicio,
      horaFin: b.horaFin || b.horaInicio,
      modulo: b.modulo,
      actividad: b.actividad,
      descripcion: b.descripcion,
      observaciones: b.observaciones ?? '',
      horas: b.horas ?? 0,
      minutos: b.minutos ?? 0,
      estado: b.estado ?? 'Finalizado',
      cargaHistorica: b.cargaHistorica ?? false
    };
  }

  private horaActual(): string {
    return new Date().toTimeString().slice(0, 5);
  }
}
