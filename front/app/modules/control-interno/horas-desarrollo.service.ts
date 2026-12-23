import { Injectable } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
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

interface CredencialLicencia {
  usuario: string;
  salt: string;
  hash: string;
  creadaEn: string;
  usadaEn: string | null;
}

const KEY_REGISTROS = 'st_horas_desarrollo';
const KEY_CONFIG = 'st_config_desarrollo';
const KEY_CRONOMETRO = 'st_cronometro_desarrollo';
const KEY_LICENCIA = 'st_licencia_desarrollo';
const KEY_CREDENCIAL = 'st_credencial_desarrollo';

const REGISTRO_HISTORICO_ID = 'historico-2026-11-28';

/**
 * Persistencia local de mesa de ayuda soporte. En esta versión no hay backend: la
 * credencial se guarda con sal y un hash simple, solo para simular demo/final.
 */
@Injectable({ providedIn: 'root' })
export class HorasDesarrolloService {
  constructor(private readonly auth: AuthService) {
    this.seedInicial();
  }

  // ── Registros ──────────────────────────────────────────────

  getAll(): RegistroHoraDesarrollo[] {
    return this.leer<RegistroHoraDesarrollo[]>(KEY_REGISTROS, [])
      .slice()
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  }

  getById(id: string): RegistroHoraDesarrollo | undefined {
    return this.getAll().find(r => r.id === id);
  }

  guardar(registro: RegistroHoraDesarrollo): RegistroHoraDesarrollo {
    const registros = this.leer<RegistroHoraDesarrollo[]>(KEY_REGISTROS, []);
    const ahora = new Date().toISOString();
    const normalizado: RegistroHoraDesarrollo = {
      ...registro,
      createdAt: registro.createdAt ?? ahora,
      updatedAt: ahora,
      autorUid: registro.autorUid || String(this.auth.getCurrentUserId() || 'local'),
      autorNombre: registro.autorNombre || this.auth.getCurrentUser(),
    };
    const indice = registros.findIndex(r => r.id === normalizado.id);
    if (indice >= 0) registros[indice] = normalizado;
    else registros.push(normalizado);
    this.escribir(KEY_REGISTROS, registros);
    return normalizado;
  }

  eliminar(id: string): void {
    this.escribir(KEY_REGISTROS, this.leer<RegistroHoraDesarrollo[]>(KEY_REGISTROS, []).filter(r => r.id !== id));
    if (this.getCronometroActivoId() === id) this.setCronometroActivo(null);
  }

  crearRegistro(borrador: BorradorHora): RegistroHoraDesarrollo {
    const ahora = new Date().toISOString();
    return this.guardar({
      id: this.nuevoId(),
      proyecto: borrador.proyecto.trim(),
      fecha: borrador.fecha,
      horaInicio: borrador.horaInicio,
      horaFin: borrador.horaFin || borrador.horaInicio,
      modulo: borrador.modulo.trim(),
      actividad: borrador.actividad,
      descripcion: borrador.descripcion.trim(),
      horas: borrador.horas ?? 0,
      minutos: borrador.minutos ?? 0,
      observaciones: borrador.observaciones?.trim() ?? '',
      estado: borrador.estado ?? 'Finalizado',
      cargaHistorica: borrador.cargaHistorica ?? false,
      autorUid: String(this.auth.getCurrentUserId() || 'local'),
      autorNombre: this.auth.getCurrentUser(),
      createdAt: ahora,
      updatedAt: ahora,
      cronometroInicioMs: null,
      cronometroAcumuladoMs: 0,
      cronometroPausado: false,
    });
  }

  // ── Cronómetro ─────────────────────────────────────────────

  getCronometroActivoId(): string | null {
    return this.leer<string | null>(KEY_CRONOMETRO, null);
  }

  getCronometroActivo(): RegistroHoraDesarrollo | undefined {
    const id = this.getCronometroActivoId();
    return id ? this.getById(id) : undefined;
  }

  setCronometroActivo(id: string | null): void {
    this.escribir(KEY_CRONOMETRO, id);
  }

  /** Impide dos tareas activas a la vez, incluso con doble clic. */
  iniciarCronometro(borrador: BorradorHora): RegistroHoraDesarrollo {
    if (this.getCronometroActivoId()) throw new Error('Ya hay una tarea en curso. Pausala o finalizala primero.');
    const registro = this.crearRegistro({
      ...borrador,
      estado: 'En curso',
      horaInicio: borrador.horaInicio || this.horaActual(),
      horaFin: '',
    });
    this.guardar({ ...registro, cronometroInicioMs: Date.now(), cronometroPausado: false });
    this.setCronometroActivo(registro.id);
    return this.getById(registro.id)!;
  }

  milisegundosActivos(registro: RegistroHoraDesarrollo): number {
    const acumulado = Number(registro.cronometroAcumuladoMs) || 0;
    if (registro.estado !== 'En curso' || registro.cronometroPausado || !registro.cronometroInicioMs) return acumulado;
    return Math.max(0, acumulado + (Date.now() - registro.cronometroInicioMs));
  }

  pausarCronometro(id: string): RegistroHoraDesarrollo {
    const registro = this.getById(id);
    if (!registro || registro.estado !== 'En curso' || registro.cronometroPausado) return registro!;
    return this.guardar({
      ...registro,
      cronometroAcumuladoMs: this.milisegundosActivos(registro),
      cronometroInicioMs: null,
      cronometroPausado: true,
    });
  }

  reanudarCronometro(id: string): RegistroHoraDesarrollo {
    const registro = this.getById(id);
    if (!registro || registro.estado !== 'En curso' || !registro.cronometroPausado) return registro!;
    return this.guardar({ ...registro, cronometroInicioMs: Date.now(), cronometroPausado: false });
  }

  /** Cierra el cronómetro y deja el registro abierto para revisión manual. */
  finalizarCronometro(id: string): RegistroHoraDesarrollo {
    const registro = this.getById(id);
    if (!registro || registro.estado !== 'En curso') return registro!;
    const totalMs = this.milisegundosActivos(registro);
    const totalMin = Math.max(0, Math.floor(totalMs / 60000));
    const finalizado = this.guardar({
      ...registro,
      estado: 'Finalizado',
      horaFin: this.horaActual(),
      horas: Math.floor(totalMin / 60),
      minutos: totalMin % 60,
      cronometroAcumuladoMs: totalMs,
      cronometroInicioMs: null,
      cronometroPausado: false,
    });
    if (this.getCronometroActivoId() === id) this.setCronometroActivo(null);
    return finalizado;
  }

  // ── Configuración ──────────────────────────────────────────

  getConfiguracion(): ConfiguracionDesarrollo {
    const data = this.leer<Partial<ConfiguracionDesarrollo>>(KEY_CONFIG, {});
    const valor = Number(data.valorHora);
    return {
      valorHora: Number.isFinite(valor) && valor >= 0 ? valor : 40000,
      moneda: data.moneda?.trim() || 'ARS',
    };
  }

  guardarConfiguracion(valorHora: number, moneda: string): ConfiguracionDesarrollo {
    const config: ConfiguracionDesarrollo = {
      valorHora: Math.max(0, Math.round(Number(valorHora) || 0)),
      moneda: moneda.trim() || 'ARS',
    };
    this.escribir(KEY_CONFIG, config);
    return config;
  }

  // ── Licencia demo / final ──────────────────────────────────

  getLicencia(): LicenciaDesarrollo {
    return this.leer<LicenciaDesarrollo>(KEY_LICENCIA, {
      modalidad: 'demo',
      demoDesde: '2026-11-28',
      demoHasta: '2026-12-28',
      activadaEn: null,
      credencialUsuario: 'cliente-demo',
    });
  }

  getCredencial(): CredencialLicencia | null {
    return this.leer<CredencialLicencia | null>(KEY_CREDENCIAL, null);
  }

  crearCredencial(usuario: string, contraseña: string): void {
    const nombre = usuario.trim();
    if (!nombre || !contraseña) throw new Error('Ingresá usuario y contraseña.');
    const salt = Math.random().toString(36).slice(2, 12);
    this.escribir(KEY_CREDENCIAL, {
      usuario: nombre,
      salt,
      hash: this.hash(nombre, contraseña, salt),
      creadaEn: new Date().toISOString(),
      usadaEn: null,
    } satisfies CredencialLicencia);
    this.escribir(KEY_LICENCIA, { ...this.getLicencia(), credencialUsuario: nombre });
  }

  activarLicencia(usuario: string, contraseña: string): boolean {
    const credencial = this.getCredencial();
    if (!credencial || credencial.usuario !== usuario.trim()) return false;
    if (this.hash(credencial.usuario, contraseña, credencial.salt) !== credencial.hash) return false;

    const activadaEn = new Date().toISOString();
    this.escribir(KEY_LICENCIA, {
      ...this.getLicencia(),
      modalidad: 'final',
      activadaEn,
      credencialUsuario: credencial.usuario,
    });
    this.escribir(KEY_CREDENCIAL, { ...credencial, usadaEn: activadaEn });
    return true;
  }

  licenciaVigente(): boolean {
    const licencia = this.getLicencia();
    return licencia.modalidad === 'final' || new Date() <= new Date(`${licencia.demoHasta}T23:59:59`);
  }

  // ── Internos ───────────────────────────────────────────────

  private seedInicial(): void {
    if (localStorage.getItem(KEY_REGISTROS) == null) {
      const ahora = new Date().toISOString();
      this.escribir(KEY_REGISTROS, [{
        id: REGISTRO_HISTORICO_ID,
        proyecto: 'Sistema de gestión y administración para residencias geriátricas (IT Solutions)',
        fecha: '2026-11-28',
        horaInicio: '09:30',
        horaFin: '',
        modulo: 'Modificación y personalización del sistema',
        actividad: 'Personalización',
        descripcion: 'Personalización del sistema actual, incluyendo modificaciones, configuraciones, mejoras e incorporaciones realizadas durante esta jornada.',
        horas: 0,
        minutos: 0,
        observaciones: 'Carga histórica inicial. Hora de finalización y duración pendientes de determinar.',
        estado: 'En curso',
        cargaHistorica: true,
        autorUid: 'historico',
        autorNombre: 'IT Solutions',
        createdAt: ahora,
        updatedAt: ahora,
        cronometroInicioMs: null,
        cronometroAcumuladoMs: 0,
        cronometroPausado: false,
      } satisfies RegistroHoraDesarrollo]);
    }
    if (localStorage.getItem(KEY_CREDENCIAL) == null) {
      const salt = 'demo-it-solutions';
      this.escribir(KEY_CREDENCIAL, {
        usuario: 'cliente-demo',
        salt,
        hash: this.hash('cliente-demo', 'DemoFinal2026!', salt),
        creadaEn: '2026-11-28T21:12:42.519Z',
        usadaEn: null,
      } satisfies CredencialLicencia);
    }
  }

  private hash(usuario: string, contraseña: string, salt: string): string {
    const entrada = `${salt}|${usuario}|${contraseña}`;
    let hash = 2166136261;
    for (let i = 0; i < entrada.length; i++) {
      hash ^= entrada.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  private horaActual(): string {
    return new Date().toTimeString().slice(0, 5);
  }

  private nuevoId(): string {
    return `h-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  private leer<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      const data = JSON.parse(raw);
      return data as T;
    } catch {
      return fallback;
    }
  }

  private escribir(key: string, valor: unknown): void {
    localStorage.setItem(key, JSON.stringify(valor));
  }
}
