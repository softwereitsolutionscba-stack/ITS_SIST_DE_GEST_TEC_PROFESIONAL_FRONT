import { AvisosService } from '../../core/ui/avisos.service';
import { ConfirmacionService } from '../../core/ui/confirmacion.service';
import { FechaPipe } from '../../core/utils/fecha.pipe';
import { formatearFechaDocumento } from '../../core/utils/fechas.utils';
import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';
import {
  ACLARACION_HORAS,
  ACTIVIDADES_DESARROLLO,
  FiltrosHoras,
  LicenciaDesarrollo,
  RegistroHoraDesarrollo,
  duracionEntreHoras,
  esDuplicado,
  filtrarRegistros,
  formatearCronometro,
  formatearDuracion,
  minutosRegistro,
  totalMinutos,
  totalizarPor,
  totalizarPorPeriodo,
  validarHoraDesarrollo,
  valorEstimado,
} from './hora-desarrollo.model';
import { BorradorHora, HorasDesarrolloService } from './horas-desarrollo.service';

interface FormularioHora extends BorradorHora {
  horaFin: string;
  horas: number;
  minutos: number;
  observaciones: string;
}

@Component({
  selector: 'app-horas-desarrollo',
  standalone: true,
  imports: [CommonModule, FormsModule, FechaEntregaPickerComponent, FechaPipe],
  templateUrl: './horas-desarrollo.component.html',
  styleUrls: ['./horas-desarrollo.component.css']
})
export class HorasDesarrolloComponent implements OnInit, OnDestroy {
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);

  readonly actividades = ACTIVIDADES_DESARROLLO;
  readonly aclaracion = ACLARACION_HORAS;
  readonly resumenes = [
    { titulo: 'Proyecto', clave: 'proyecto' },
    { titulo: 'Módulo', clave: 'modulo' },
    { titulo: 'Actividad', clave: 'actividad' },
    { titulo: 'Mes', clave: 'mes' },
    { titulo: 'Año', clave: 'anio' },
  ] as const;

  seccion: 'registro' | 'licencia' = 'registro';
  formulario: FormularioHora = this.formularioVacio();
  modoEdicion = false;
  editandoId: string | null = null;

  registros: RegistroHoraDesarrollo[] = [];
  filtros: FiltrosHoras = { proyecto: '', desde: '', hasta: '', modulo: '', actividad: '' };

  valorHora = 40000;
  moneda = 'ARS';
  licencia!: LicenciaDesarrollo;
  credencialUsuario = '';
  contrasenaNueva = '';
  usuarioActivacion = '';
  contrasenaActivacion = '';

  cronometroActivo: RegistroHoraDesarrollo | undefined;
  cronometroTexto = '00:00:00';
  private temporizador: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly servicio: HorasDesarrolloService,
    private readonly auth: AuthService
  ) {}

  ngOnInit(): void {
    this.licencia = this.servicio.getLicencia();
    this.recargar();
    const config = this.servicio.getConfiguracion();
    this.valorHora = config.valorHora;
    this.moneda = config.moneda;
    this.credencialUsuario = this.licencia.credencialUsuario;
    this.temporizador = setInterval(() => this.actualizarCronometro(), 1000);
  }

  ngOnDestroy(): void {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  // ── Formulario manual ──────────────────────────────────────

  private formularioVacio(): FormularioHora {
    const hoy = new Date();
    return {
      proyecto: '',
      fecha: `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`,
      horaInicio: new Date().toTimeString().slice(0, 5),
      horaFin: '',
      modulo: '',
      actividad: 'Desarrollo',
      descripcion: '',
      observaciones: '',
      horas: 0,
      minutos: 0,
      estado: 'Finalizado',
      cargaHistorica: false,
    };
  }

  private aviso(texto: string, error = false): void {
    this.avisos.mostrar(error ? 'error' : 'success', texto);
  }

  private comoRegistro(): RegistroHoraDesarrollo {
    const ahora = new Date().toISOString();
    const existente = this.editandoId ? this.servicio.getById(this.editandoId) : undefined;
    return {
      id: this.editandoId ?? 'borrador',
      proyecto: this.formulario.proyecto,
      fecha: this.formulario.fecha,
      horaInicio: this.formulario.horaInicio,
      horaFin: this.formulario.estado === 'Finalizado' ? this.calcularHoraFin() : '',
      modulo: this.formulario.modulo,
      actividad: this.formulario.actividad,
      descripcion: this.formulario.descripcion,
      horas: Number(this.formulario.horas) || 0,
      minutos: Number(this.formulario.minutos) || 0,
      observaciones: this.formulario.observaciones ?? '',
      estado: this.formulario.estado ?? 'Finalizado',
      cargaHistorica: existente?.cargaHistorica ?? false,
      autorUid: existente?.autorUid ?? String(this.auth.getCurrentUserId() || 'local'),
      autorNombre: existente?.autorNombre ?? this.auth.getCurrentUser(),
      createdAt: existente?.createdAt ?? ahora,
      updatedAt: ahora,
      cronometroInicioMs: existente?.cronometroInicioMs ?? null,
      cronometroAcumuladoMs: existente?.cronometroAcumuladoMs ?? 0,
      cronometroPausado: existente?.cronometroPausado ?? false,
    };
  }

  private calcularHoraFin(): string {
    const inicio = this.formulario.horaInicio;
    const duracion = (Number(this.formulario.horas) || 0) * 60 + (Number(this.formulario.minutos) || 0);
    const [horas, minutos] = inicio.split(':').map(Number);
    if (!Number.isFinite(horas) || !Number.isFinite(minutos)) return inicio;
    const total = (horas * 60 + minutos + duracion) % (24 * 60);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  async guardar(): Promise<void> {
    const candidato = this.comoRegistro();
    const error = validarHoraDesarrollo(candidato);
    if (error) return this.aviso(error, true);
    if (esDuplicado(this.registros, candidato)) {
      return this.aviso('Ya existe un registro con esa fecha, horario y descripción.', true);
    }

    const mensaje = this.editandoId && this.servicio.getById(this.editandoId)
      ? 'Registro actualizado correctamente.'
      : 'Registro guardado correctamente.';
    try {
      if (this.editandoId && this.servicio.getById(this.editandoId)) {
        await this.servicio.guardar(candidato);
      } else {
        await this.servicio.crearRegistro({ ...this.formulario, horaFin: candidato.horaFin, estado: candidato.estado });
      }
    } catch (error) {
      return this.aviso((error as Error).message, true);
    }
    this.nuevoRegistro();
    this.recargar();
    this.aviso(mensaje);
  }

  calcularDesdeHorarios(): void {
    const duracion = duracionEntreHoras(this.formulario.horaInicio, this.formulario.horaFin);
    if (!duracion) return this.aviso('La hora de finalización debe ser mayor a la de inicio.', true);
    this.formulario.horas = duracion.horas;
    this.formulario.minutos = duracion.minutos;
    this.aviso(`Duración calculada: ${formatearDuracion(duracion.horas, duracion.minutos)}.`);
  }

  nuevoRegistro(): void {
    this.formulario = this.formularioVacio();
    this.modoEdicion = false;
    this.editandoId = null;
  }

  cancelar(): void {
    this.nuevoRegistro();
    this.aviso('Edición cancelada.');
  }

  editar(registro: RegistroHoraDesarrollo): void {
    this.formulario = {
      proyecto: registro.proyecto,
      fecha: registro.fecha,
      horaInicio: registro.horaInicio,
      horaFin: registro.horaFin,
      modulo: registro.modulo,
      actividad: registro.actividad,
      descripcion: registro.descripcion,
      observaciones: registro.observaciones,
      horas: registro.horas,
      minutos: registro.minutos,
      estado: registro.estado,
      cargaHistorica: registro.cargaHistorica,
    };
    this.editandoId = registro.id;
    this.modoEdicion = true;
    this.aviso('');
  }

  // ── Cronómetro ─────────────────────────────────────────────

  async iniciarTarea(tipo?: 'pruebas' | 'actualizaciones'): Promise<void> {
    if (tipo === 'pruebas') {
      this.formulario.modulo = 'Pruebas generales del sistema';
      this.formulario.actividad = 'Mantenimiento';
    }
    if (tipo === 'actualizaciones') {
      this.formulario.modulo = 'Actualizaciones y reportes';
      this.formulario.actividad = 'Actualización';
    }
    try {
      await this.servicio.iniciarCronometro(this.formulario);
      this.aviso('Tarea iniciada. El cronómetro quedó guardado.');
      this.recargar();
    } catch (error) {
      this.aviso((error as Error).message, true);
    }
  }

  async pausar(): Promise<void> {
    if (!this.cronometroActivo) return;
    await this.servicio.pausarCronometro(this.cronometroActivo.id);
    this.recargar();
    this.aviso('Cronómetro pausado.');
  }

  async reanudar(): Promise<void> {
    if (!this.cronometroActivo) return;
    await this.servicio.reanudarCronometro(this.cronometroActivo.id);
    this.recargar();
    this.aviso('Cronómetro reanudado.');
  }

  async finalizar(): Promise<void> {
    if (!this.cronometroActivo) return;
    const finalizado = await this.servicio.finalizarCronometro(this.cronometroActivo.id);
    this.recargar();
    this.editar(finalizado);
    this.aviso('Tarea finalizada. Revisá la duración antes de guardar.');
  }

  private actualizarCronometro(): void {
    if (this.cronometroActivo) {
      this.cronometroTexto = formatearCronometro(this.servicio.milisegundosActivos(this.cronometroActivo));
    } else {
      this.cronometroTexto = '00:00:00';
    }
  }

  // ── Historial y resúmenes ──────────────────────────────────

  private recargar(): void {
    this.registros = this.servicio.getAll();
    this.cronometroActivo = this.servicio.getCronometroActivo();
    this.actualizarCronometro();
  }

  get registrosFiltrados(): RegistroHoraDesarrollo[] {
    return filtrarRegistros(this.registros, this.filtros);
  }

  get totalMinutosFiltrados(): number {
    return totalMinutos(this.registrosFiltrados);
  }

  get totalDuracion(): string {
    return formatearDuracion(Math.floor(this.totalMinutosFiltrados / 60), this.totalMinutosFiltrados % 60);
  }

  get estimado(): number {
    return valorEstimado(this.totalMinutosFiltrados, this.valorHora);
  }

  itemsResumen(clave: 'proyecto' | 'modulo' | 'actividad' | 'mes' | 'anio') {
    if (clave === 'mes' || clave === 'anio') return totalizarPorPeriodo(this.registrosFiltrados, clave);
    return totalizarPor(this.registrosFiltrados, clave);
  }

  duracion(registro: RegistroHoraDesarrollo): string {
    const total = minutosRegistro(registro);
    return formatearDuracion(Math.floor(total / 60), total % 60);
  }

  limpiarFiltros(): void {
    this.filtros = { proyecto: '', desde: '', hasta: '', modulo: '', actividad: '' };
  }

  async eliminar(registro: RegistroHoraDesarrollo): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar este registro de horas?', `${formatearFechaDocumento(registro.fecha)} · ${registro.proyecto}`, 'No se puede deshacer.')) return;
    await this.servicio.eliminar(registro.id);
    if (this.editandoId === registro.id) this.nuevoRegistro();
    this.recargar();
    this.aviso('Registro eliminado.');
  }

  async guardarConfiguracion(): Promise<void> {
    const config = await this.servicio.guardarConfiguracion(this.valorHora, this.moneda);
    this.valorHora = config.valorHora;
    this.moneda = config.moneda;
    this.aviso('Valor de referencia guardado.');
  }

  // ── Licencia ───────────────────────────────────────────────

  async crearCredencial(): Promise<void> {
    try {
      await this.servicio.crearCredencial(this.credencialUsuario, this.contrasenaNueva);
      this.contrasenaNueva = '';
      this.licencia = this.servicio.getLicencia();
      this.aviso('Credencial guardada. La licencia sigue en modo demo hasta activarla.');
    } catch (error) {
      this.aviso((error as Error).message, true);
    }
  }

  async activarLicencia(): Promise<void> {
    if (await this.servicio.activarLicencia(this.usuarioActivacion, this.contrasenaActivacion)) {
      this.contrasenaActivacion = '';
      this.licencia = this.servicio.getLicencia();
      this.aviso('Licencia final activada correctamente.');
    } else {
      this.aviso('Usuario o contraseña incorrectos.', true);
    }
  }

  get licenciaVigente(): boolean {
    return this.servicio.licenciaVigente();
  }

  // ── Informe PDF ────────────────────────────────────────────

  async generarPdf(): Promise<void> {
    const { descargarPdfHoras } = await import('./horas-desarrollo.pdf');
    descargarPdfHoras({
      proyecto: this.filtros.proyecto || 'Todos los proyectos',
      desde: this.filtros.desde,
      hasta: this.filtros.hasta,
      registros: this.registrosFiltrados,
      totalMinutos: this.totalMinutosFiltrados,
      valorHora: this.valorHora,
      moneda: this.moneda,
      valorEstimado: this.estimado,
      generadoEn: new Date().toLocaleString('es-AR'),
    });
    this.aviso('Informe PDF generado.');
  }
}
