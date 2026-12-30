import { CambiosSinGuardarService, PantallaConCambios } from '../../../../core/ui/cambios-sin-guardar';
import { ControlEdicion } from '../../../../core/services/novedades.service';
import { AvisosService } from '../../../../core/ui/avisos.service';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DatosTercerizado, WorkOrder, WorkOrderService, HistorialEntry } from '../../work-order.service';
import { TRANSICIONES } from '../../estados-orden';
import { CONTROLES, ListaControl, RespuestaControl } from '../../lista-control';
import { MarcasService } from '../../marcas.service';
import { ModelosService } from '../../modelos.service';
import { CatalogoEquiposService } from '../../../../core/services/catalogo-equipos.service';
import { TiposEquipoService } from '../../tipos-equipo.service';
import { ConfiguracionPresupuestoService } from '../../configuracion-presupuesto.service';
import { Cliente } from '../../../clientes-y-empresas/cliente.model';
import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';
import { Tecnico } from '../../../tecnicos/tecnico.model';
import { TecnicosService } from '../../../tecnicos/tecnicos.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ConfiguracionRecepcionService } from '../../../../core/services/configuracion-recepcion.service';
import { UserRole } from '../../../usuarios/usuario.model';
import { UsuariosService } from '../../../usuarios/usuarios.service';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { MOTIVO_ABANDONO_AUTOMATICO } from '../../../../core/utils/abandono.utils';
import { hoyISO, hoyTexto } from '../../../../core/utils/fechas.utils';
import {
  formatearImporte as formatearImportes,
  formatearImporteEnCursoEntero,
  formatearImporteEntero as formatearEntero,
  normalizarImporteEntero
} from '../../../../core/utils/importes.utils';
import {
  calcularRecargoUrgencia,
  RecargoUrgenciaTipo,
  ResumenRecargoUrgencia
} from '../../../../core/utils/recargo-urgencia.utils';
import { dividirNombreCompleto, dividirNombreParaAlta, nombresDePila, unirNombreApellido } from '../../../../core/utils/nombres.utils';
import { separarAccesorios } from '../../../../core/utils/accesorios.utils';
import { mensajeDeError } from '../../../../core/datos/api.service';

const ESTADOS_TERMINALES: WorkOrder['estado'][] = ['Entregada', 'Sin Reparación', 'Cancelada', 'Abandonado'];

type ImporteControl = 'costoEstimado' | 'costoFinal' | 'sena' | 'costoMinimoReparacion' | 'costoTotalManual';

interface CargaTrabajo {
  activos: number;
  total: number;
  porcentaje: number;
}

@Component({
  standalone: false,
  selector: 'app-new-work-order',
  templateUrl: './new-work-order.component.html',
  styleUrls: ['./new-work-order.component.scss']
})
export class NewWorkOrderComponent implements OnInit, OnDestroy, PantallaConCambios {
  private readonly cambios = inject(CambiosSinGuardarService);
  /** Copia de lo cargado antes de que la persona empiece a editar. */
  private copiaInicial = '';
  private yaInteractuo = false;
  private guardado = false;
  private readonly avisos = inject(AvisosService);
  readonly edicion = new ControlEdicion('ordenes', 'esta orden');

  form!: FormGroup;
  modoEdicion = false;
  ordenId: number | null = null;
  nroOrden: number = 0;
  estadoActual: WorkOrder['estado'] = 'Ingresada';
  estadoGuardado: WorkOrder['estado'] = 'Ingresada';
  estadoDropdownOpen = false;
  prioridadDropdownOpen = false;
  fechaHoy: string = '';
  private guardando = false;

  // Cliente search
  clienteBusqueda = '';
  sugerencias: Cliente[] = [];
  clientesRegistrados: Cliente[] = [];
  listadoClientesAbierto = false;
  clienteSeleccionado: Cliente | null = null;
  mostrarSugerencias = false;
  crearClienteAlGuardar = false;
  /** Tipo de entidad que se está creando desde el buscador de la orden. */
  tipoNuevaEntidad: 'cliente' | 'empresa' = 'cliente';
  /** Muestra los botones de cliente solo cuando el usuario los necesita. */
  clienteAccionesVisibles = false;
  private sugerenciasTimer: any;

  get nombreClienteVinculado(): string {
    const cliente = this.clienteSeleccionado;
    return nombresDePila(cliente?.nombre, cliente?.apellido);
  }

  get apellidoClienteVinculado(): string {
    const cliente = this.clienteSeleccionado;
    return cliente?.apellido || dividirNombreCompleto(cliente?.nombre).apellido;
  }

  estados: WorkOrder['estado'][] = [
    'Ingresada', 'Presupuestada', 'Aceptada',
    'En Reparación Interna', 'En Reparación Externa', 'Lista para entregar', 'Entregada', 'Sin Reparación', 'Cancelada', 'Abandonado'
  ];

  readonly prioridades: NonNullable<WorkOrder['prioridad']>[] = ['Baja', 'Normal', 'Alta', 'Urgente'];

  marcas: string[] = [];
  marcaDropdownOpen = false;
  modelos: string[] = [];
  modeloDropdownOpen = false;
  tiposEquipo: string[] = [];
  tipoEquipoDropdownOpen = false;
  tipoEquipoBusqueda = '';
  costoMinimoTipoEquipoDropdownOpen = false;
  costoMinimoTipoEquipoBusqueda = '';

  importeFocus: ImporteControl | null = null;
  private importeTexto: Partial<Record<ImporteControl, string>> = {};
  private importesTocados = new Set<ImporteControl>();

  diasPresupuesto: number[] = [7, 15, 30, 45, 60];
  diasPresupuestoPorDefecto = 30;
  costoPresupuestoPorDefecto: number | null = null;
  costoPresupuestoGeneral: number | null = 0;
  /** Mínimos independientes por modalidad, generales y por tipo de equipo. */
  costoMinimoGeneral = 0;
  costosMinimosPorEquipo: Record<string, number> = {};
  costoMinimoPresupuesto = 0;
  costosMinimosPorEquipoPresupuesto: Record<string, number> = {};
  valorPresupuestoPorEquipo: Record<string, number> = {};
  sinCostoPresupuestoPorDefecto = false;

  /** La modalidad "Con precio / Sin costo" siempre es elegible; el valor configurado es solo el inicial. */
  get puedeElegirModalidadPresupuesto(): boolean {
    return true;
  }
  opcionCobrarCargaDirecta = false;
  /** Habilita la elección de "¿SE COBRA EL PRESUPUESTO?"; si está off, no se cobra. */
  cobrarPresupuestoHabilitado = true;
  /** Configuración inicial del recargo; la aplicada queda snapshoteada en cada orden. */
  recargoUrgenciaTipo: RecargoUrgenciaTipo = 'porcentaje';
  recargoUrgenciaValor = 0;
  /** Activa/desactiva el bloque completo de "Deja SIM / Deja SD". */
  dejaHabilitado = false;
  private costoEstimadoAnterior: number | null = null;

  get esCargaDirecta(): boolean {
    return !this.f['soloPresupuesto']?.value;
  }

  get resumenRecargoUrgencia(): ResumenRecargoUrgencia {
    return calcularRecargoUrgencia(
      this.f?.['costoEstimado']?.value,
      !!this.f?.['urgente']?.value,
      this.recargoUrgenciaTipo,
      this.recargoUrgenciaValor
    );
  }

  get precioBase(): number { return this.resumenRecargoUrgencia.precioBase; }
  get recargoUrgencia(): number { return this.resumenRecargoUrgencia.recargoUrgencia; }
  get totalFinal(): number { return this.resumenRecargoUrgencia.totalFinal; }

  /** Mínimo inicial cargado para el equipo y la modalidad de la orden. */
  get costoMinimoReparacion(): number {
    const valor = Number(this.f?.['costoMinimoReparacion']?.value ?? this.costoMinimoReparacionConfigurado());
    if (Number.isFinite(valor) && valor >= 0) return valor;
    return this.costoMinimoReparacionConfigurado();
  }

  /** Equipo seleccionado (nombre real cuando es "Otro"). */
  get equipoCostoMinimo(): string {
    const tipoEquipo = String(this.f?.['tipoEquipo']?.value ?? '').trim();
    return tipoEquipo === 'Otro'
      ? (String(this.f?.['tipoEquipoOtro']?.value ?? '').trim() || 'Otro')
      : tipoEquipo;
  }

  /** Mínimo guardado específicamente para el equipo actual (0 si no hay uno propio). */
  get costoMinimoGuardadoEquipo(): number {
    const presupuesto = !!this.f?.['soloPresupuesto']?.value;
    const minimos = presupuesto ? this.costosMinimosPorEquipoPresupuesto : this.costosMinimosPorEquipo;
    return Number(minimos[this.equipoCostoMinimo] ?? 0);
  }

  /** Mínimo inicial configurado para el equipo y la modalidad actuales. */
  private costoMinimoReparacionConfigurado(): number {
    const equipo = this.equipoCostoMinimo;
    const presupuesto = !!this.f?.['soloPresupuesto']?.value;
    const minimosPorEquipo = presupuesto ? this.costosMinimosPorEquipoPresupuesto : this.costosMinimosPorEquipo;
    const minimoGeneral = presupuesto ? this.costoMinimoPresupuesto : this.costoMinimoGeneral;
    return minimosPorEquipo[equipo] ?? minimoGeneral;
  }

  private sincronizarCostoMinimoReparacion(): void {
    if (!this.form) return;
    const valor = this.costoMinimoReparacionConfigurado();
    this.form.patchValue({ costoMinimoReparacion: valor }, { emitEvent: false });
    this.importeTexto.costoMinimoReparacion = formatearEntero(valor) || '0';
  }

  /** Incluye el valor guardado en la orden aunque ya no esté en la configuración. */
  get diasPresupuestoOpciones(): number[] {
    const valor = Number(this.form?.get('diasPresupuesto')?.value);
    return Array.from(new Set([
      ...this.diasPresupuesto,
      ...(Number.isInteger(valor) && valor > 0 ? [valor] : [])
    ])).sort((a, b) => a - b);
  }

  readonly transicionesMapa = TRANSICIONES;

  get transicionesDisponibles() {
    return this.transicionesMapa[this.estadoActual] ?? [];
  }

  get estadosDisponibles(): WorkOrder['estado'][] {
    const transiciones = this.transicionesMapa[this.estadoGuardado] ?? [];
    return [this.estadoGuardado, ...transiciones.map(t => t.estado)];
  }

  badgeClass(estado: WorkOrder['estado']): Record<string, boolean> {
    return {
      'estado--ingresada':      estado === 'Ingresada',
      'estado--presupuestada':  estado === 'Presupuestada',
      'estado--aceptada':       estado === 'Aceptada',
      'estado--reparacion-interna': estado === 'En Reparación Interna',
      'estado--reparacion-externa': estado === 'En Reparación Externa',
      'estado--lista':          estado === 'Lista para entregar',
      'estado--entregada':      estado === 'Entregada',
      'estado--sin-reparacion': estado === 'Sin Reparación',
      'estado--cancelada':      estado === 'Cancelada',
      'estado--abandonado':     estado === 'Abandonado',
    };
  }

  prioridadClass(prioridad?: string): Record<string, boolean> {
    return {
      'prioridad--baja':    prioridad === 'Baja',
      'prioridad--normal':  !prioridad || prioridad === 'Normal',
      'prioridad--alta':    prioridad === 'Alta',
      'prioridad--urgente': prioridad === 'Urgente',
    };
  }

  togglePrioridadDropdown(): void {
    this.prioridadDropdownOpen = !this.prioridadDropdownOpen;
  }

  seleccionarPrioridad(prioridad: NonNullable<WorkOrder['prioridad']>): void {
    this.form.patchValue({
      prioridad,
      urgente: prioridad === 'Urgente'
    });
    this.prioridadDropdownOpen = false;
  }

  prioridadDescripcion(prioridad: NonNullable<WorkOrder['prioridad']>): string {
    const descripciones: Record<NonNullable<WorkOrder['prioridad']>, string> = {
      Baja: 'Sin urgencia',
      Normal: 'Atención estándar',
      Alta: 'Requiere atención preferente',
      Urgente: 'Atención inmediata'
    };
    return descripciones[prioridad];
  }

  seleccionarEstado(estado: WorkOrder['estado']): void {
    this.estadoActual = estado;
    this.form.patchValue({ estado });
    if (estado === 'Entregada' && !this.form.value.fechaEntrega) {
      this.form.patchValue({ fechaEntrega: this.fechaHoy, fechaEntregaHabilitada: true });
    }
    if (estado === 'Abandonado' && !this.form.value.motivoCierre) {
      this.form.patchValue({ motivoCierre: MOTIVO_ABANDONO_AUTOMATICO });
    }
    this.estadoDropdownOpen = false;
  }

  setFechaEntrega(fecha: string): void {
    this.f['fechaEntrega'].setValue(fecha);
    this.f['fechaEntrega'].markAsDirty();
    this.f['fechaEntrega'].markAsTouched();
  }

  /** Orden tal como está guardada, para mostrar y registrar sus pagos. */
  ordenGuardada: WorkOrder | null = null;

  /** Saldo según lo que hay en pantalla, antes de contar los pagos. */
  get aCobrar(): number {
    const final = this.f['costoFinal']?.value;
    if (final == null || final === '') return this.saldoPagar;
    return Math.max(0, Number(final) - Number(this.f['sena']?.value ?? 0) - this.presupuestoDescontable);
  }

  // ── Lista de control ──
  readonly controles = CONTROLES;
  listaControl: ListaControl = {};

  /** Sin respuesta queda como «no se comprobó». */
  responderControl(clave: string, respuesta?: RespuestaControl): void {
    const { [clave]: _, ...resto } = this.listaControl;
    this.listaControl = respuesta ? { ...resto, [clave]: respuesta } : resto;
  }

  // ── PIN del equipo ──
  /** Al abrir una orden guardada, la clave queda tapada hasta tocar «Mostrar». */
  pinOculto = false;

  tabActivo: 'datos' | 'historial' = 'datos';
  ordenHistorial: HistorialEntry[] = [];
  userRole: UserRole = 'Administrador';
  tecnicos: Tecnico[] = [];
  nombresUsuariosActivos: string[] = [];
  permitirTecnicosRecibir = false;
  tecnicosRecepcion: { nombre: string; etiqueta: string }[] = [];
  tecnicoBusqueda = '';
  sugerenciasTecnicos: Tecnico[] = [];
  tecnicoSeleccionado: Tecnico | null = null;
  mostrarSugerenciasTecnicos = false;
  private sugerenciasTecnicoTimer: any;
  private cargaPorTecnico = new Map<number, CargaTrabajo>();

  private static readonly BLOQUEO_MOVIL    = ['Sin bloqueo', 'PIN', 'Patrón', 'Contraseña', 'Huella digital'];
  /** Notebooks y PC (y equipos sin categoría móvil) solo admiten PIN o contraseña. */
  private static readonly BLOQUEO_EQUIPO   = ['Sin bloqueo', 'PIN', 'Contraseña'];
  private static readonly TIPOS_STANDARD   = ['Celular', 'PC', 'Notebook', 'Tablet', 'Impresora', 'Otro'];

  get tiposBloqueoDisponibles(): string[] {
    const tipo = this.form?.get('tipoEquipo')?.value;
    return tipo === 'Celular' || tipo === 'Tablet'
      ? NewWorkOrderComponent.BLOQUEO_MOVIL
      : NewWorkOrderComponent.BLOQUEO_EQUIPO;
  }

  get tipoEsPersonalizado(): boolean {
    const tipo = this.form?.get('tipoEquipo')?.value;
    return tipo === 'Otro' || !NewWorkOrderComponent.TIPOS_STANDARD.includes(tipo);
  }

  /** "Deja SIM / Deja SD" solo aplica a celulares y tablets. */
  get mostrarOpcionesSim(): boolean {
    const tipo = this.form?.get('tipoEquipo')?.value;
    return tipo === 'Celular' || tipo === 'Tablet';
  }

  /** Refresca marcas y modelos según el tipo y la marca actualmente elegidos. */
  sincronizarCatalogo(): void {
    if (!this.form) { this.marcas = []; this.modelos = []; return; }
    const tipo = String(this.f?.['tipoEquipo']?.value ?? '').trim();
    const marca = String(this.f?.['marca']?.value ?? '').trim();
    this.marcas = this.catalogo.getMarcas(tipo);
    this.modelos = this.catalogo.getModelos(tipo, marca);
  }

  onTipoEquipoChange(): void {
    const tipo = String(this.form.get('tipoEquipo')?.value ?? '').trim();
    // Al cambiar el tipo, se descartan la marca y el modelo que no correspondan.
    const normalizada = this.catalogo.normalizarSeleccion(
      tipo,
      this.form.get('marca')?.value,
      this.form.get('modelo')?.value
    );
    if (normalizada.marca !== (this.form.get('marca')?.value ?? '') ||
        normalizada.modelo !== (this.form.get('modelo')?.value ?? '')) {
      this.form.patchValue({ marca: normalizada.marca, modelo: normalizada.modelo });
    }
    this.sincronizarCatalogo();
    const bloqueoActual = this.form.get('tipoBloqueo')?.value;
    if (!this.tiposBloqueoDisponibles.includes(bloqueoActual)) {
      this.form.patchValue({ tipoBloqueo: 'Sin bloqueo', pin: '' });
      this.limpiarPatron();
    }
    if (this.form.get('tipoEquipo')?.value !== 'Otro') {
      this.form.patchValue({ tipoEquipoOtro: '' });
    }
    if (!this.mostrarOpcionesSim) {
      this.form.patchValue({ dejaSim: false, dejaMicroSD: false });
    }
    this.sincronizarCostoMinimoReparacion();
    this.cargarValorPresupuestoPorEquipo();
  }

  /** El check habilita/deshabilita la elección de si se cobra el presupuesto. */
  onCobrarPresupuestoHabilitadoChange(habilitado: boolean): void {
    this.cobrarPresupuestoHabilitado = habilitado;
    const control = this.form.get('politicaPresupuesto');
    if (!control) return;
    if (habilitado) {
      control.enable({ emitEvent: false });
      control.setValue('cobrar', { emitEvent: false });
    } else {
      control.setValue('noCobrar', { emitEvent: false });
      control.disable({ emitEvent: false });
    }
  }

  private sincronizarCobrarPresupuesto(): void {
    const control = this.form.get('politicaPresupuesto');
    if (!control) return;
    if (this.cobrarPresupuestoHabilitado) {
      control.enable({ emitEvent: false });
    } else {
      control.disable({ emitEvent: false });
    }
  }

  /** Al elegir "Sí se cobra", habilita el valor y trae lo guardado para el equipo. */
  onPoliticaPresupuestoChange(): void {
    if (this.f['politicaPresupuesto']?.value === 'cobrar') {
      // En modo Presupuesto el monto está detrás de "Sin costo": lo activamos.
      if (this.f['soloPresupuesto']?.value && this.f['sinCosto']?.value) {
        this.form.patchValue({ sinCosto: false });
        this.sincronizarBloqueoPresupuesto();
      }
      this.cargarValorPresupuestoPorEquipo();
    }
  }

  /** Carga el valor del presupuesto guardado para el equipo elegido (si existe). */
  private cargarValorPresupuestoPorEquipo(): void {
    if (this.f['sinCosto']?.value) return;
    const valor = this.valorPresupuestoPorEquipo[this.equipoCostoMinimo];
    if (valor == null || valor <= 0) return;
    this.form.patchValue({ costoEstimado: valor }, { emitEvent: false });
    this.costoEstimadoAnterior = valor;
    this.importeTexto.costoEstimado = formatearEntero(valor);
  }

  // ── Asociaciones marca/modelo desde el historial de órdenes ──
  /** modelos por marca, armado con las órdenes ya guardadas. */
  private modelosPorMarca: Record<string, string[]> = {};
  /** marca por modelo (para completar la marca al escribir un modelo conocido). */
  private marcaPorModelo: Record<string, string> = {};

  private cargarAsociacionesHistorial(): void {
    this.modelosPorMarca = {};
    this.marcaPorModelo = {};
    this.service.getAll().forEach(o => {
      const marca = String(o.marca ?? '').trim();
      const modelo = String(o.modelo ?? '').trim();
      if (!marca) return;
      const clave = marca.toLocaleLowerCase('es');
      const lista = this.modelosPorMarca[clave] ?? [];
      if (modelo && !lista.some(m => m.toLocaleLowerCase('es') === modelo.toLocaleLowerCase('es'))) {
        lista.push(modelo);
      }
      this.modelosPorMarca[clave] = lista;
      if (modelo && !this.marcaPorModelo[modelo.toLocaleLowerCase('es')]) {
        this.marcaPorModelo[modelo.toLocaleLowerCase('es')] = marca;
      }
    });
  }

  /** Modelos correspondientes a la marca actualmente elegida. */
  get modelosDeLaMarcaActual(): string[] {
    const marca = String(this.f['marca']?.value ?? '').trim().toLocaleLowerCase('es');
    return this.modelosPorMarca[marca] ?? [];
  }

  // ── Catálogo de marcas ──────────────────────────────────
  get marcaBuscada(): string {
    return String(this.f['marca']?.value ?? '').trim();
  }

  get marcasFiltradas(): string[] {
    const busqueda = this.marcaBuscada.toLocaleLowerCase('es');
    if (!busqueda) return this.marcas;
    return this.marcas.filter(m => m.toLocaleLowerCase('es').includes(busqueda));
  }

  get marcaNueva(): string | null {
    const valor = this.marcaBuscada;
    if (!valor) return null;
    const existe = this.marcas.some(m => m.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'));
    return existe ? null : valor;
  }

  onMarcaFocus(): void {
    this.marcaDropdownOpen = true;
  }

  /** Autocompleta la marca cuando el texto escrito coincide con una registrada. */
  onMarcaInput(event: Event): void {
    const texto = (event.target as HTMLInputElement).value.trim();
    if (texto.length < 2) return;
    const coincidencias = this.marcas.filter(m =>
      m.toLocaleLowerCase('es').includes(texto.toLocaleLowerCase('es')));
    const exacta = coincidencias.find(m => m.toLocaleLowerCase('es') === texto.toLocaleLowerCase('es'));
    if (exacta) return;
    if (coincidencias.length === 1) {
      this.form.patchValue({ marca: coincidencias[0] });
      this.marcaDropdownOpen = true;
    }
  }

  /** Termina de escribir con Enter y carga la marca con el mismo sistema que el equipo. */
  async onMarcaEnter(event: Event): Promise<void> {
    event.preventDefault();
    await this.cargarNuevaMarca();
  }

  seleccionarMarca(marca: string): void {
    const tipo = String(this.f['tipoEquipo']?.value ?? '').trim();
    const normalizada = this.catalogo.normalizarSeleccion(tipo, marca, this.f['modelo']?.value);
    this.form.patchValue({ marca, modelo: normalizada.modelo });
    this.marcaDropdownOpen = false;
    this.sincronizarCatalogo();
  }

  /** El texto escrito se carga al hacer clic, igual que «Cargar nuevo equipo». */
  async cargarNuevaMarca(): Promise<void> {
    const valor = this.marcaNueva;
    if (!valor) return;
    const tipo = String(this.f['tipoEquipo']?.value ?? '').trim();

    await this.catalogo.agregarMarca(tipo, valor);
    this.form.patchValue({ marca: valor, modelo: '' });
    this.marcaDropdownOpen = false;
    this.sincronizarCatalogo();
    this.showToast('success', `Marca "${valor}" cargada correctamente.`);
  }

  // ── Catálogo de modelos ─────────────────────────────────
  get modeloBuscado(): string {
    return String(this.f['modelo']?.value ?? '').trim();
  }

  get modelosFiltrados(): string[] {
    const busqueda = this.modeloBuscado.toLocaleLowerCase('es');
    if (!busqueda) return this.modelos;
    return this.modelos.filter(m => m.toLocaleLowerCase('es').includes(busqueda));
  }

  /** Aparece siempre que el modelo escrito no esté registrado. */
  get modeloNuevo(): string | null {
    const valor = this.modeloBuscado;
    if (!valor) return null;
    const existe = this.modelos.some(m => m.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es'));
    return existe ? null : valor;
  }

  onModeloFocus(): void {
    this.modeloDropdownOpen = true;
  }

  /** Completa el modelo registrado y le asigna la marca que tuvo en el historial. */
  onModeloInput(event: Event): void {
    const texto = (event.target as HTMLInputElement).value.trim();
    if (texto.length < 2) return;
    const coincidencias = this.modelos.filter(m =>
      m.toLocaleLowerCase('es').includes(texto.toLocaleLowerCase('es')));
    if (coincidencias.length === 1) {
      this.form.patchValue({ modelo: coincidencias[0] });
      this.modeloDropdownOpen = true;
    }
  }

  seleccionarModelo(modelo: string): void {
    this.form.patchValue({ modelo });
    this.modeloDropdownOpen = false;
  }

  async cargarNuevoModelo(): Promise<void> {
    const valor = this.modeloNuevo;
    if (!valor) return;
    const tipo = String(this.f['tipoEquipo']?.value ?? '').trim();
    const marca = String(this.f['marca']?.value ?? '').trim();

    await this.catalogo.agregarModelo(tipo, marca, valor);
    this.form.patchValue({ modelo: valor });
    this.modeloDropdownOpen = false;
    this.sincronizarCatalogo();
    this.showToast('success', `Modelo "${valor}" cargado correctamente.`);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const objetivo = event.target as HTMLElement | null;
    if (this.tipoEquipoDropdownOpen && !objetivo?.closest('.tipo-equipo-field, .tipo-equipo-dropdown')) {
      // Se cierra el panel pero se conserva lo escrito para poder cargarlo después.
      this.tipoEquipoDropdownOpen = false;
    }
    if (this.costoMinimoTipoEquipoDropdownOpen && !objetivo?.closest('.costo-minimo-equipo-field')) {
      this.costoMinimoTipoEquipoDropdownOpen = false;
    }
  }

  get tiposEquipoFiltrados(): string[] {
    const busqueda = this.tipoEquipoBusqueda.trim().toLocaleLowerCase('es');
    if (!busqueda) return this.tiposEquipo;
    return this.tiposEquipo.filter(t => t.toLocaleLowerCase('es').includes(busqueda));
  }

  get tipoEquipoNuevoBuscado(): string | null {
    const valor = this.tipoEquipoBusqueda.trim();
    if (!valor) return null;
    const existe = this.tiposEquipo.some(
      t => t.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es')
    );
    return existe ? null : valor;
  }

  get costoMinimoTiposEquipoFiltrados(): string[] {
    const busqueda = this.costoMinimoTipoEquipoBusqueda.trim().toLocaleLowerCase('es');
    if (!busqueda) return this.tiposEquipo;
    return this.tiposEquipo.filter(t => t.toLocaleLowerCase('es').includes(busqueda));
  }

  get costoMinimoTipoEquipoNuevoBuscado(): string | null {
    const valor = this.costoMinimoTipoEquipoBusqueda.trim();
    if (!valor) return null;
    const existe = this.tiposEquipo.some(
      t => t.toLocaleLowerCase('es') === valor.toLocaleLowerCase('es')
    );
    return existe ? null : valor;
  }

  toggleTipoEquipoDropdown(): void {
    this.tipoEquipoDropdownOpen = !this.tipoEquipoDropdownOpen;
  }

  /** Termina de escribir con Enter y carga el equipo si todavía no existe. */
  async onTipoEquipoEnter(event: Event): Promise<void> {
    event.preventDefault();
    if (this.tipoEquipoNuevoBuscado) {
      await this.cargarNuevoEquipo();
      return;
    }
    if (this.tiposEquipoFiltrados.length === 1) {
      this.seleccionarTipoEquipo(this.tiposEquipoFiltrados[0]);
    }
  }

  seleccionarTipoEquipo(tipo: string): void {
    const busqueda = this.tipoEquipoBusqueda.trim();
    this.form.patchValue({
      tipoEquipo: tipo,
      tipoEquipoOtro: tipo === 'Otro' ? busqueda : '',
    });
    this.tipoEquipoBusqueda = '';
    this.tipoEquipoDropdownOpen = false;
    this.onTipoEquipoChange();
  }

  get tipoEquipoNuevo(): string | null {
    const valor = String(this.f['tipoEquipoOtro']?.value ?? '').trim();
    return valor || null;
  }

  async crearTipoEquipo(): Promise<void> {
    const valor = this.tipoEquipoNuevo;
    if (!valor) return;

    this.tiposEquipo = await this.tiposEquipoService.agregar(valor);
    this.form.patchValue({ tipoEquipo: valor, tipoEquipoOtro: '' });
    this.onTipoEquipoChange();
    this.showToast('success', `Tipo "${valor}" creado correctamente.`);
  }

  /** El texto buscado se carga directamente, sin pedirlo otra vez. */
  async cargarNuevoEquipo(): Promise<void> {
    const valor = this.tipoEquipoNuevoBuscado;
    if (!valor) return;

    this.tiposEquipo = await this.tiposEquipoService.agregar(valor);
    this.form.patchValue({ tipoEquipo: valor, tipoEquipoOtro: '' });
    this.tipoEquipoBusqueda = '';
    this.tipoEquipoDropdownOpen = false;
    this.onTipoEquipoChange();
    this.showToast('success', `Equipo "${valor}" cargado correctamente.`);
  }

  toggleCostoMinimoTipoEquipoDropdown(): void {
    this.costoMinimoTipoEquipoDropdownOpen = !this.costoMinimoTipoEquipoDropdownOpen;
  }

  seleccionarTipoEquipoCostoMinimo(tipo: string): void {
    const busqueda = this.costoMinimoTipoEquipoBusqueda.trim();
    this.form.patchValue({
      tipoEquipo: tipo,
      tipoEquipoOtro: tipo === 'Otro' ? busqueda : '',
    });
    this.costoMinimoTipoEquipoBusqueda = '';
    this.costoMinimoTipoEquipoDropdownOpen = false;
    this.onTipoEquipoChange();
  }

  async cargarNuevoEquipoCostoMinimo(): Promise<void> {
    const valor = this.costoMinimoTipoEquipoNuevoBuscado;
    if (!valor) return;

    this.tiposEquipo = await this.tiposEquipoService.agregar(valor);
    this.form.patchValue({ tipoEquipo: valor, tipoEquipoOtro: '' });
    this.costoMinimoTipoEquipoBusqueda = '';
    this.costoMinimoTipoEquipoDropdownOpen = false;
    this.onTipoEquipoChange();
    this.showToast('success', `Equipo "${valor}" cargado correctamente.`);
  }

  async onCostoMinimoTipoEquipoEnter(event: Event): Promise<void> {
    event.preventDefault();
    if (this.costoMinimoTipoEquipoNuevoBuscado) {
      await this.cargarNuevoEquipoCostoMinimo();
      return;
    }
    if (this.costoMinimoTiposEquipoFiltrados.length === 1) {
      this.seleccionarTipoEquipoCostoMinimo(this.costoMinimoTiposEquipoFiltrados[0]);
    }
  }

  // Posiciones de los 9 puntos del patrón (SVG viewBox 180x180)
  readonly dotPositions = [
    {x: 30, y: 30}, {x: 90, y: 30}, {x: 150, y: 30},
    {x: 30, y: 90}, {x: 90, y: 90}, {x: 150, y: 90},
    {x: 30, y: 150}, {x: 90, y: 150}, {x: 150, y: 150}
  ];
  patron: number[] = []; // secuencia de dots seleccionados (1-9)

  get patternSegments(): Array<{x1:number; y1:number; x2:number; y2:number}> {
    const segs = [];
    for (let i = 0; i < this.patron.length - 1; i++) {
      const a = this.dotPositions[this.patron[i] - 1];
      const b = this.dotPositions[this.patron[i + 1] - 1];
      segs.push({x1: a.x, y1: a.y, x2: b.x, y2: b.y});
    }
    return segs;
  }

  selectDot(dotNumber: number): void {
    if (this.patron.includes(dotNumber)) return;
    this.patron.push(dotNumber);
    this.form.patchValue({ pin: this.patron.join('') });
  }

  patronStepOf(dotNumber: number): number {
    return this.patron.indexOf(dotNumber); // -1 si no está seleccionado
  }

  limpiarPatron(): void {
    this.patron = [];
    this.form.patchValue({ pin: '' });
  }

  onTipoBloqueoChange(): void {
    this.limpiarPatron();
    this.form.patchValue({
      tieneContrasena: this.f['tipoBloqueo']?.value === 'Contraseña'
    });
  }

  onTieneContrasenaChange(): void {
    if (!this.f['tieneContrasena'].value) {
      this.form.patchValue({ pin: '' });
      this.patron = [];
    }
  }

  /** Sin el check, no se recibe nada y el dato no se guarda ni se imprime. */
  onAccesoriosHabilitadosChange(habilitado: boolean): void {
    this.form.patchValue({ accesoriosHabilitados: habilitado });
    if (!habilitado) this.form.patchValue({ accesorios: '' });
  }

  /** DNI del cliente o, si no se cargó, su número de registro interno. */
  get identificadorClienteRotulo(): string {
    const dni = String(this.f?.['dni']?.value ?? '').trim();
    if (dni) return dni;
    const cliente = this.clienteSeleccionado as (Cliente & { dni?: string; cuit?: string }) | null;
    const documento = String(cliente?.dni ?? cliente?.cuit ?? '').trim();
    if (documento) return documento;
    const id = cliente?.id;
    return id != null ? `#${id}` : 's/d';
  }

  /**
   * Cada accesorio recibido con su rótulo listo para pegar en la cosa que deja
   * el cliente: (CTE: DNI/NRP / ORD:nro).
   */
  get accesoriosRotuladosPreview(): string[] {
    if (!this.f?.['accesoriosHabilitados']?.value) return [];
    const nro = this.nroOrden || '—';
    return separarAccesorios(this.f['accesorios']?.value)
      .map(item => `${item} (CTE: ${this.identificadorClienteRotulo} / ORD:${nro})`);
  }

  /**
   * Acomoda los accesorios en el propio textarea: uno por línea y con los datos
   * del cliente y la orden entre paréntesis. Se aplica al salir del campo, al
   * guardar y al abrir una orden, así el valor queda siempre parejo.
   */
  formatearAccesorios(): void {
    const control = this.form?.get('accesorios');
    if (!control) return;
    const items = separarAccesorios(control.value)
      .map(item => item.replace(/\s*\(CTE:\s*[^)]*\/\s*ORD:[^)]*\)\s*$/i, '').trim())
      .filter(Boolean);
    if (!items.length) return;
    const nro = this.nroOrden || '—';
    const rotulo = `(CTE: ${this.identificadorClienteRotulo} / ORD:${nro})`;
    const valor = items.map(item => `${item} ${rotulo}`).join('\n');
    if (valor !== control.value) {
      control.setValue(valor);
    }
  }

  /** Check para habilitar o no el cobro del costo mínimo (Carga directa y Presupuesto). */
  onCobrarCostoMinimoChange(cobrar: boolean): void {
    this.form.patchValue({ cobrarCostoMinimo: cobrar });
  }

  /** Valor del presupuesto que corresponde descontar al completar la reparación. */
  get presupuestoDescontable(): number {
    const fv = this.form?.getRawValue?.() ?? {};
    // Solo se descuenta si el cobro del presupuesto está habilitado y la
    // política indica que se descuenta al aceptar/consolidar la reparación.
    if (!fv || !this.cobrarPresupuestoHabilitado || fv.politicaPresupuesto !== 'cobrar') return 0;
    const valor = Number(fv.costoEstimado ?? 0);
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  }

  /** Aviso profesional una vez que la reparación quedó realizada. */
  get mostrarAvisoDescuentoPresupuesto(): boolean {
    return (this.estadoActual === 'Lista para entregar' || this.estadoActual === 'Entregada')
      && this.presupuestoDescontable > 0;
  }

  /** "Sin observaciones": deshabilita el campo y limpia lo escrito. */
  onSinObservacionesChange(sinObservaciones: boolean): void {
    const control = this.form.get('observaciones');
    if (!control) return;
    if (sinObservaciones) {
      control.setValue('', { emitEvent: false });
      control.disable({ emitEvent: false });
    } else {
      control.enable({ emitEvent: false });
    }
  }

  private sincronizarObservaciones(): void {
    const sin = !!this.f['sinObservacionesIngreso']?.value;
    const control = this.form.get('observaciones');
    if (!control) return;
    if (sin) {
      control.setValue('', { emitEvent: false });
      control.disable({ emitEvent: false });
    } else {
      control.enable({ emitEvent: false });
    }
  }

  /** "no deja SIM/SD": se desactivan y limpian Deja SIM y Deja SD. */
  onSinDejaSimSDChange(sinDeja?: boolean): void {
    const marcado = sinDeja ?? !!this.f['sinDejaSimSD']?.value;
    this.dejaHabilitado = !marcado;
    const sim = this.form.get('dejaSim');
    const sd = this.form.get('dejaMicroSD');
    if (marcado) {
      this.form.patchValue({ dejaSim: false, dejaMicroSD: false }, { emitEvent: false });
      sim?.disable({ emitEvent: false });
      sd?.disable({ emitEvent: false });
    } else {
      sim?.enable({ emitEvent: false });
      sd?.enable({ emitEvent: false });
    }
  }

  private sincronizarDeja(): void {
    this.onSinDejaSimSDChange(!!this.f['sinDejaSimSD']?.value);
  }

  /** Alterna entre "Presupuesto" y "Carga directa" (monto total, seña y saldo). */
  onSoloPresupuestoChange(soloPresupuesto?: boolean): void {
    const solo = soloPresupuesto ?? !!this.f['soloPresupuesto'].value;
    this.form.patchValue({ soloPresupuesto: solo });
    this.sincronizarBloqueoPresupuesto();
    this.sincronizarCostoMinimoReparacion();

    if (solo) {
      // La seña se conserva al cambiar de modo: siempre se descuenta del total.
      // Si el usuario ya cargó un monto, lo respetamos; si no, aplicamos el valor de Configuración.
      if (!this.importesTocados.has('costoEstimado')) {
        this.aplicarValoresPresupuestoConfigurados();
      } else {
        this.sincronizarBloqueoPresupuesto();
      }
      return;
    }

    // La carga directa siempre trabaja con un monto total.
    if (this.f['sinCosto'].value) {
      this.form.patchValue({ sinCosto: false }, { emitEvent: false });
    }

    // Una orden nueva por Carga directa no hereda el valor configurado del presupuesto:
    // si el usuario todavía no escribió un monto propio, arranca en cero.
    if (!this.modoEdicion && !this.importesTocados.has('costoEstimado')) {
      this.form.patchValue({ costoEstimado: 0 }, { emitEvent: false });
      this.importeTexto.costoEstimado = '0';
    }

    // El monto total real es independiente del costo mínimo inicial.
  }

  /** Alterna entre "Sin costo" y "Valor del presupuesto". */
  onSinCostoChange(sinCosto?: boolean): void {
    const sin = sinCosto ?? !!this.f['sinCosto'].value;
    this.form.patchValue({ sinCosto: sin });
    if (sin) {
      const actual = Number(this.f['costoEstimado'].value);
      if (Number.isFinite(actual) && actual > 0) this.costoEstimadoAnterior = actual;
      this.form.patchValue({ costoEstimado: 0 });
      this.importeTexto.costoEstimado = '';
      return;
    }

    const valor = this.costoEstimadoAnterior ?? this.costoPresupuestoPorDefecto;
    this.form.patchValue({ costoEstimado: valor });
    if (valor != null) {
      this.importeTexto.costoEstimado = formatearEntero(valor);
    } else {
      delete this.importeTexto.costoEstimado;
    }
  }

  /** El importe y los días se toman de Configuración; la modalidad es elegible si hay valor. */
  private aplicarValoresPresupuestoConfigurados(preservarSinCosto: boolean = false): void {
    if (this.modoEdicion || !this.f['soloPresupuesto']?.value) return;
    const sinCosto = preservarSinCosto && this.puedeElegirModalidadPresupuesto
      ? !!this.f['sinCosto']?.value
      : (this.sinCostoPresupuestoPorDefecto || !this.puedeElegirModalidadPresupuesto);
    const costo = sinCosto ? 0 : (this.costoPresupuestoPorDefecto ?? 0);
    this.form.patchValue({
      sinCosto,
      costoEstimado: costo,
      diasPresupuesto: this.diasPresupuestoPorDefecto
    }, { emitEvent: false });
    this.costoEstimadoAnterior = sinCosto ? null : (this.costoPresupuestoPorDefecto ?? null);
    this.importeTexto.costoEstimado = formatearEntero(costo);
    this.sincronizarBloqueoPresupuesto();
    this.cargarValorPresupuestoPorEquipo();
  }

  /** Bloquea importe y vigencia; habilita la modalidad solo si hay valor configurado. */
  private sincronizarBloqueoPresupuesto(): void {
    const bloquear = !!this.f['soloPresupuesto']?.value;
    ['diasPresupuesto'].forEach(nombre => {
      const control = this.form.get(nombre);
      if (!control) return;
      if (bloquear) control.disable({ emitEvent: false });
      else control.enable({ emitEvent: false });
    });

    const sinCosto = this.form.get('sinCosto');
    if (sinCosto) {
      // Siempre se puede activar/desactivar "Sin costo" en modo Presupuesto.
      sinCosto.enable({ emitEvent: false });
    }
  }

  get f() { return this.form.controls; }

  /**
   * Costo total: valor cargado manualmente por el usuario (empieza en 0).
   * El monto inicial y el monto total son solo informativos.
   */
  get costoTotal(): number {
    const valor = Number(this.f?.['costoTotalManual']?.value ?? 0);
    return Number.isFinite(valor) ? valor : 0;
  }

  /**
   * Total a pagar = monto inicial (si está habilitado) + costo total escrito
   * - seña recibida. Si la reparación es urgente, se suma el recargo configurado.
   */
  get montoTotalCalculado(): number {
    const inicial = this.f['cobrarCostoMinimo']?.value ? this.costoMinimoReparacion : 0;
    const base = Math.max(0, Math.round((inicial + this.costoTotal -
      Number(this.f['sena']?.value ?? 0) - this.presupuestoDescontable) * 100) / 100);
    const recargo = calcularRecargoUrgencia(
      base,
      !!this.f['urgente']?.value,
      this.recargoUrgenciaTipo,
      this.recargoUrgenciaValor
    );
    return recargo.totalFinal;
  }

  get saldoPagar(): number {
    return this.montoTotalCalculado;
  }

  /** Formatea importes en pesos argentinos: 4999 -> "4.999", 4999.5 -> "4.999,50". */
  formatearImporte(valor: number | string | null | undefined): string {
    return formatearImportes(valor);
  }

  /** Importes de carga: enteros, agrupados y con el cero como campo vacío. */
  formatearImporteEntero(valor: number | string | null | undefined): string {
    return formatearEntero(valor);
  }

  /** Muestra el importe agrupado con puntos; el cero queda como campo vacío. */
  valorImporte(control: ImporteControl): string {
    return this.importeTexto[control] ?? formatearEntero(this.f[control].value);
  }

  /**
   * Formatea en vivo (20000 -> "20.000") usando solo enteros, mantiene el valor
   * numérico en el formulario y conserva la posición del cursor.
   */
  onImporteInput(event: Event, control: ImporteControl): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntes = (input.value.slice(0, cursor).match(/\d/g) ?? []).length;
    const alFinal = cursor === input.value.length;
    const texto = formatearImporteEnCursoEntero(input.value);

    this.importesTocados.add(control);
    this.importeTexto[control] = texto;
    const numero = normalizarImporteEntero(texto);
    this.form.get(control)?.setValue(
      numero,
      { emitEvent: false, emitModelToViewChange: false }
    );
    // Recordar lo que escribió el usuario para restaurarlo al volver de "Sin costo".
    if (control === 'costoEstimado') this.costoEstimadoAnterior = numero;

    input.value = texto;
    const posicion = alFinal ? texto.length : this.posicionPorDigitos(texto, digitosAntes);
    if (typeof input.setSelectionRange === 'function') {
      input.setSelectionRange(posicion, posicion);
    }
  }

  private posicionPorDigitos(texto: string, cantidad: number): number {
    if (cantidad <= 0) return 0;
    let vistos = 0;
    for (let i = 0; i < texto.length; i++) {
      if (/\d/.test(texto[i])) vistos++;
      if (vistos === cantidad) return i + 1;
    }
    return texto.length;
  }

  async onImporteBlur(event: Event, control: ImporteControl): Promise<void> {
    let valor = this.f[control].value;
    if ((control === 'costoMinimoReparacion' || control === 'costoTotalManual') &&
        (valor === null || valor === undefined || valor === '')) {
      valor = 0;
      this.form.patchValue({ [control]: 0 }, { emitEvent: false });
    }
    let texto = formatearEntero(valor);
    if ((control === 'costoMinimoReparacion' || control === 'costoTotalManual') && !texto) texto = '0';
    this.importeTexto[control] = texto;
    (event.target as HTMLInputElement).value = texto;

    // Grabamos el mínimo por tipo de equipo para poder editarlo luego en Configuración.
    // Los precios del taller no los define un técnico externo.
    if (this.authService.getCurrentUserRole() === 'Técnico Externo') return;
    if (control === 'costoMinimoReparacion' && this.importesTocados.has(control)) {
      await this.guardarCostoMinimoPorEquipo();
    }
    // Grabamos el VALOR del presupuesto por equipo (distinto del costo mínimo).
    // Aplica en Presupuesto y en Orden directa cuando se eligió "Sí se cobra".
    if (control === 'costoEstimado' && this.importesTocados.has(control) &&
        (!!this.f['soloPresupuesto']?.value || this.f['politicaPresupuesto']?.value === 'cobrar')) {
      await this.guardarValorPresupuestoPorEquipo();
    }
  }

  /** Valor del presupuesto guardado para el equipo actual. */
  get valorPresupuestoGuardadoEquipo(): number {
    return Number(this.valorPresupuestoPorEquipo[this.equipoCostoMinimo] ?? 0);
  }

  /** Persiste el valor del presupuesto escrito, asociado al tipo de equipo. */
  private async guardarValorPresupuestoPorEquipo(): Promise<void> {
    const equipo = this.equipoCostoMinimo;
    if (!equipo) return;
    const valor = Number(this.f['costoEstimado']?.value ?? 0);
    if (!Number.isFinite(valor) || valor < 0) return;

    const config = await this.configuracionPresupuestoService.guardarValorPresupuestoPorEquipo(equipo, valor);
    this.valorPresupuestoPorEquipo = { ...config.valorPresupuestoPorEquipo };
    this.showToast('success', `Valor del presupuesto guardado para ${equipo}. Podés editarlo en Configuración.`);
  }

  /** Persiste el costo mínimo escrito asociado al tipo de equipo y a la modalidad. */
  private async guardarCostoMinimoPorEquipo(): Promise<void> {
    const tipoEquipo = String(this.f['tipoEquipo']?.value ?? '').trim();
    const equipo = tipoEquipo === 'Otro'
      ? String(this.f['tipoEquipoOtro']?.value ?? '').trim() || 'Otro'
      : tipoEquipo;
    if (!equipo) return;

    const valor = Number(this.f['costoMinimoReparacion']?.value ?? 0);
    if (!Number.isFinite(valor) || valor < 0) return;

    const presupuesto = !!this.f['soloPresupuesto']?.value;
    const config = await this.configuracionPresupuestoService.guardarMinimoPorEquipo(equipo, valor, presupuesto);
    if (presupuesto) this.costosMinimosPorEquipoPresupuesto = { ...config.costoMinimoPorEquipoPresupuesto };
    else this.costosMinimosPorEquipo = { ...config.costoMinimoPorEquipo };

    this.showToast('success', `Costo mínimo de reparación guardado para ${equipo}. Podés editarlo en Configuración.`);
  }

  constructor(
    private fb: FormBuilder,
    private service: WorkOrderService,
    private clientesService: ClientesYEmpresasService,
    private tecnicosService: TecnicosService,
    private usuariosService: UsuariosService,
    private authService: AuthService,
    private configuracionRecepcionService: ConfiguracionRecepcionService,
    private marcasService: MarcasService,
    private modelosService: ModelosService,
    private catalogo: CatalogoEquiposService,
    private tiposEquipoService: TiposEquipoService,
    private configuracionPresupuestoService: ConfiguracionPresupuestoService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.fechaHoy = hoyTexto();
    this.tiposEquipo = this.tiposEquipoService.getAll();
    const configPresupuesto = this.configuracionPresupuestoService.get();
    this.diasPresupuesto = configPresupuesto.dias;
    this.diasPresupuestoPorDefecto = configPresupuesto.diasPorDefecto;
    this.costoPresupuestoPorDefecto = configPresupuesto.costoPresupuesto;
    this.costoPresupuestoGeneral = configPresupuesto.costoPresupuestoGeneral ?? 0;
    this.costoMinimoGeneral = configPresupuesto.costoMinimoReparacion ?? 0;
    this.costosMinimosPorEquipo = configPresupuesto.costoMinimoPorEquipo ?? {};
    this.costoMinimoPresupuesto = configPresupuesto.costoMinimoPresupuesto ?? 0;
    this.costosMinimosPorEquipoPresupuesto = configPresupuesto.costoMinimoPorEquipoPresupuesto ?? {};
    this.valorPresupuestoPorEquipo = configPresupuesto.valorPresupuestoPorEquipo ?? {};
    this.sinCostoPresupuestoPorDefecto = configPresupuesto.sinCostoPresupuesto;
    this.opcionCobrarCargaDirecta = configPresupuesto.opcionCobrarCargaDirecta;
    this.recargoUrgenciaTipo = configPresupuesto.recargoUrgenciaTipo ?? 'porcentaje';
    this.recargoUrgenciaValor = configPresupuesto.recargoUrgenciaValor ?? 0;
    this.userRole = this.authService.getCurrentUserRole();
    this.tecnicos = this.tecnicosService.getAll().filter(t => t.activo);
    // Deduplicamos por nombre (sin importar mayúsculas) para que no aparezca dos veces "Administrador".
    const vistos = new Set<string>();
    this.nombresUsuariosActivos = this.usuariosService.getAll()
      .filter(u => u.activo)
      .map(u => String(u.nombre ?? '').trim())
      .filter(nombre => {
        if (!nombre) return false;
        const clave = nombre.toLocaleLowerCase('es');
        if (vistos.has(clave)) return false;
        vistos.add(clave);
        return true;
      });
    this.calcularCargaTrabajo();
    this.permitirTecnicosRecibir = this.configuracionRecepcionService.get().permitirTecnicosRecibir;
    this.tecnicosRecepcion = this.permitirTecnicosRecibir
      ? this.tecnicos
          .filter(t => t.activo)
          .map(t => ({
            nombre: t.nombre,
            etiqueta: `${t.nombre} (Técnico${t.puedeRecibirEquipos ? ' · autorizado' : ''} · ${this.cargaDe(t.id).activos} en curso)`
          }))
      : [];
    this.initForm();
    this.aplicarValoresPresupuestoConfigurados();

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      const orden = this.service.getById(id);
      if (orden) {
        this.modoEdicion = true;
        this.ordenId = id;
        this.nroOrden = orden.nro;
        this.estadoActual = orden.estado;
        this.patchForm(orden);
        this.ordenGuardada = orden;
        this.edicion.abrir(id);
        this.listaControl = { ...orden.listaControl };
        this.pinOculto = !!orden.pin;
        this.sincronizarBloqueoPresupuesto();
        if (orden.clienteId) {
          const clientes = this.clientesService.getAll();
          const c = clientes.find(cl => cl.id === orden.clienteId);
          if (c) this.clienteSeleccionado = c;
        }
        this.formatearAccesorios();
        if (orden.tecnicoId) {
          const t = this.tecnicos.find(t => t.id === orden.tecnicoId);
          if (t) this.tecnicoSeleccionado = t;
        }
      } else {
        this.router.navigate(['/ordenes']);
      }
    } else {
      this.nroOrden = this.service.getNextNumber();
      if (this.userRole !== 'Administrador') {
        this.form.patchValue({ recibioPor: this.authService.getCurrentUser() });
      }
    }
    this.copiaInicial = this.copiaActual();
    this.cambios.registrar(this);
  }

  ngOnDestroy(): void {
    this.cambios.quitar(this);
  }

  /** La comparación arranca en el primer toque: lo que el sistema completa solo no cuenta como cambio. */
  @HostListener('pointerdown')
  @HostListener('focusin')
  recordarInicio(): void {
    if (this.yaInteractuo) return;
    this.yaInteractuo = true;
    this.copiaInicial = this.copiaActual();
  }

  tieneCambiosSinGuardar(): boolean {
    return !this.guardado && !this.ordenBloqueada && this.copiaActual() !== this.copiaInicial;
  }

  /** Al cerrar o recargar la pestaña solo se puede mostrar el aviso del propio navegador. */
  @HostListener('window:beforeunload', ['$event'])
  avisarAlCerrar(evento: BeforeUnloadEvent): void {
    if (this.tieneCambiosSinGuardar()) evento.preventDefault();
  }

  private copiaActual(): string {
    return JSON.stringify([
      this.form.getRawValue(), this.clienteSeleccionado?.id, this.tecnicoSeleccionado?.id, this.estadoActual,
      CONTROLES.map(c => this.listaControl[c.clave] ?? '')
    ]);
  }

  private initForm(): void {
    this.form = this.fb.group({
      nombre:               [''],
      apellido:             [''],
      telefono:             [''],
      dni:                  [''],
      domicilio:            [''],
      tipoEquipo:           ['Celular', Validators.required],
      tipoEquipoOtro:       [''],
      marca:                ['', Validators.required],
      modelo:               [''],
      accesoriosHabilitados: [false],
      accesorios:           [''],
      dejaSim:              [false],
      dejaMicroSD:          [false],
      sinDejaSimSD:         [false],
      falla:                ['', Validators.required],
      observaciones:        [''],
      sinObservacionesIngreso: [false],
      fechaEntrega:            ['', Validators.required],
      fechaEntregaHabilitada: [true],
      tipoBloqueo:          ['Sin bloqueo'],
      tieneContrasena:      [false],
      pin:                  [''],
      soloPresupuesto:         [true],
      diasPresupuesto:         [this.diasPresupuestoPorDefecto],
      sinCosto:                [this.sinCostoPresupuestoPorDefecto],
      politicaPresupuesto:     [this.sinCostoPresupuestoPorDefecto ? 'noCobrar' : 'cobrar'],
      presupuestoGeneral:      [this.costoPresupuestoGeneral > 0],
      costoEstimado:           [this.sinCostoPresupuestoPorDefecto
                                  ? 0
                                  : this.costoPresupuestoPorDefecto],
      cobrarCostoMinimo:       [true],
      costoMinimoReparacion:   [0],
      sena:                    [null],
      costoTotalManual:        [0],
      costoFinal:              [null],
      observacionesFinales:    [''],
      garantia:                [''],
      estado:                  ['Ingresada'],
      descripcionPresupuesto:  [''],
      motivoCierre:            [''],
      tecnicoId:               [null],
      urgente:                 [false],
      recibioPor:              [''],
      reparadoPor:             [''],
      entregadoPor:            [''],
      prioridad:               ['Normal']
    });

    this.cobrarPresupuestoHabilitado = this.f['politicaPresupuesto']?.value !== 'noCobrar';
    this.sincronizarCobrarPresupuesto();
    this.sincronizarCatalogo();
    this.costoEstimadoAnterior = this.sinCostoPresupuestoPorDefecto
      ? null
      : this.costoPresupuestoPorDefecto;
    if (this.f['costoEstimado'].value != null) {
      this.importeTexto.costoEstimado = formatearEntero(this.f['costoEstimado'].value);
    }
    this.sincronizarDeja();
    this.sincronizarObservaciones();
    this.sincronizarCostoMinimoReparacion();
  }

  private patchForm(orden: WorkOrder): void {
    this.recargoUrgenciaTipo = orden.tipoRecargoUrgencia ?? this.recargoUrgenciaTipo;
    this.recargoUrgenciaValor = orden.valorRecargoUrgencia ?? this.recargoUrgenciaValor;
    const isCustomTipo = !NewWorkOrderComponent.TIPOS_STANDARD.includes(orden.tipoEquipo);
    const nombreSeparado = dividirNombreCompleto(orden.nombre);
    this.form.patchValue({
      nombre:               nombresDePila(orden.nombre, orden.apellido) || nombreSeparado.nombre,
      apellido:             orden.apellido ?? nombreSeparado.apellido,
      telefono:             orden.telefono,
      dni:                  orden.dni ?? '',
      domicilio:            orden.domicilio ?? '',
      tipoEquipo:           isCustomTipo ? 'Otro' : orden.tipoEquipo,
      tipoEquipoOtro:       isCustomTipo ? orden.tipoEquipo : '',
      marca:                orden.marca,
      modelo:               orden.modelo ?? '',
      accesoriosHabilitados: orden.accesoriosHabilitados ?? !!orden.accesorios?.trim(),
      accesorios:           orden.accesorios ?? '',
      dejaSim:              orden.dejaSim ?? false,
      dejaMicroSD:          orden.dejaMicroSD ?? false,
      sinDejaSimSD:         !!orden.sinDejaSimSD,
      falla:                orden.falla,
      observaciones:        orden.observaciones ?? '',
      sinObservacionesIngreso: !!orden.sinObservacionesIngreso,
      fechaEntrega:            orden.fechaEntrega ?? '',
      fechaEntregaHabilitada: !!orden.fechaEntrega,
      tipoBloqueo:          orden.tipoBloqueo ?? 'Sin bloqueo',
      tieneContrasena:      orden.tieneContrasena ?? (orden.tipoBloqueo === 'Contraseña' && !!orden.pin),
      pin:                  orden.pin ?? '',
      soloPresupuesto:         orden.soloPresupuesto ?? true,
      diasPresupuesto:         orden.diasPresupuesto ?? this.diasPresupuestoPorDefecto,
      sinCosto:                !!orden.sinCostoPresupuesto,
      politicaPresupuesto:     orden.politicaPresupuesto === 'noCobrar' || orden.sinCostoPresupuesto
                                 ? 'noCobrar'
                                 : 'cobrar',
      presupuestoGeneral:      !!orden.presupuestoGeneral,
      costoEstimado:           orden.costoEstimado ?? null,
      cobrarCostoMinimo:       orden.cobrarCostoMinimo ?? true,
      costoMinimoReparacion:   orden.costoMinimoReparacion ?? 0,
      sena:                    orden.sena ?? null,
      costoFinal:              orden.costoFinal ?? null,
      // montoTotal ya tiene restadas la seña y el presupuesto: cargarlo acá los descontaría otra vez.
      costoTotalManual:        orden.costoTotalCalculado ?? orden.montoTotal ?? 0,
      observacionesFinales:    orden.observacionesFinales ?? '',
      garantia:                orden.garantia ?? '',
      estado:                  orden.estado,
      descripcionPresupuesto:  orden.descripcionPresupuesto ?? '',
      motivoCierre:            orden.motivoCierre ?? '',
      tecnicoId:               orden.tecnicoId ?? null,
      urgente:                 !!orden.urgente,
      recibioPor:              orden.recibioPor ?? '',
      reparadoPor:             orden.reparadoPor ?? '',
      entregadoPor:            orden.entregadoPor ?? '',
      prioridad:               orden.prioridad ?? 'Normal'
    });
    this.cobrarPresupuestoHabilitado = this.f['politicaPresupuesto']?.value !== 'noCobrar';
    this.sincronizarCobrarPresupuesto();
    this.sincronizarCatalogo();
    this.estadoActual = orden.estado;
    this.estadoGuardado = orden.estado;
    this.costoEstimadoAnterior = orden.sinCostoPresupuesto
      ? null
      : (orden.costoEstimado ?? null);
    if (orden.costoEstimado != null) {
      this.importeTexto.costoEstimado = formatearEntero(orden.costoEstimado);
    }
    this.importeTexto.costoMinimoReparacion = formatearEntero(orden.costoMinimoReparacion ?? 0) || '0';
    // Si la orden vieja trae un bloqueo que no aplica al tipo de equipo actual,
    // se normaliza para que el desplegable no quede vacío.
    if (!this.tiposBloqueoDisponibles.includes(this.f['tipoBloqueo']?.value)) {
      this.form.patchValue({ tipoBloqueo: 'Sin bloqueo', pin: '' }, { emitEvent: false });
      this.patron = [];
    } else if (orden.tipoBloqueo === 'Patrón' && orden.pin) {
      this.patron = orden.pin.split('').map(Number).filter(n => n >= 1 && n <= 9);
    }
    // Toda la orden es editable, incluso en estados avanzados o entregada.
    // El número, la fecha de creación y el historial se conservan al guardar.
    this.form.enable({ emitEvent: false });
    this.sincronizarDeja();
    this.sincronizarObservaciones();
    this.ordenHistorial = orden.historial ?? [];
  }

  get ordenBloqueada(): boolean {
    return false;
  }

  formatFecha(iso: string): string {
    return new Date(iso).toLocaleString('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  private buildHistorialEntry(de: string | null, a: string): HistorialEntry {
    return {
      fecha: new Date().toISOString(),
      usuario: this.authService.getCurrentUser(),
      de,
      a
    };
  }

  get equipoBloqueado(): boolean {
    return false;
  }

  get clienteBloqueado(): boolean {
    return false;
  }

  /** Indica si se puede cargar un cliente nuevo (siempre que no coincida con uno ya registrado). */
  get puedeCrearCliente(): boolean {
    const q = this.clienteBusqueda.trim().toLowerCase();
    if (q.length < 1) return true;
    const resultados = this.clientesService.getAll().filter(c =>
      c.nombre.toLowerCase().includes(q) ||
      c.telefono.toLowerCase().includes(q)
    );
    return resultados.length === 0;
  }

  // ── Cliente search ────────────────────────────────────────

  /** Revela los botones de cliente al enfocar el buscador. */
  mostrarAccionesCliente(): void {
    this.clienteAccionesVisibles = true;
  }

  /** Muestra el listado completo de clientes ya registrados en el sistema. */
  abrirListadoClientes(): void {
    clearTimeout(this.sugerenciasTimer);
    this.clienteAccionesVisibles = true;
    this.clientesRegistrados = this.clientesService.getAll();
    this.listadoClientesAbierto = !this.listadoClientesAbierto;
    this.mostrarSugerencias = false;
    this.crearClienteAlGuardar = false;
  }

  elegirClienteRegistrado(cliente: Cliente): void {
    this.listadoClientesAbierto = false;
    this.seleccionarCliente(cliente);
  }

  onClienteInput(event: Event): void {
    this.clienteBusqueda = (event.target as HTMLInputElement).value;
    this.clienteAccionesVisibles = true;
    this.listadoClientesAbierto = false;
    const q = this.clienteBusqueda.trim().toLowerCase();
    if (q.length < 1) {
      this.sugerencias = [];
      this.mostrarSugerencias = false;
      return;
    }
    this.sugerencias = this.clientesService.getAll()
      .filter(c =>
        c.nombre.toLowerCase().includes(q) ||
        c.telefono.toLowerCase().includes(q)
      )
      .slice(0, 6);
    this.mostrarSugerencias = true;
    this.crearClienteAlGuardar = false;
  }

  ocultarSugerencias(): void {
    this.sugerenciasTimer = setTimeout(() => {
      this.mostrarSugerencias = false;
    }, 200);
  }

  seleccionarCliente(c: Cliente): void {
    clearTimeout(this.sugerenciasTimer);
    this.clienteSeleccionado = c;
    this.sugerencias = [];
    this.clienteBusqueda = '';
    this.mostrarSugerencias = false;
    this.crearClienteAlGuardar = false;
    this.clienteAccionesVisibles = false;
    const nombreSeparado = dividirNombreCompleto(c.nombre);
    this.form.patchValue({
      nombre:    c.nombres || nombresDePila(c.nombre, c.apellido) || nombreSeparado.nombre,
      apellido:  c.apellido || nombreSeparado.apellido,
      telefono:  c.telefono,
      domicilio: c.domicilio ?? ''
    });
    // Si el registro del cliente ya tiene DNI, se usa para rotular sus accesorios.
    const dniCliente = String((c as Cliente & { dni?: string }).dni ?? '').trim();
    if (dniCliente) this.form.patchValue({ dni: dniCliente });
  }

  desvincularCliente(): void {
    this.clienteSeleccionado = null;
    this.sugerencias = [];
    this.clienteBusqueda = '';
    this.mostrarSugerencias = false;
    this.listadoClientesAbierto = false;
    this.crearClienteAlGuardar = false;
    this.clienteAccionesVisibles = false;
  }

  /** Igual que "Crear nuevo cliente", pero marca el alta como empresa. */
  marcarCrearNuevaEmpresa(): void {
    this.tipoNuevaEntidad = 'empresa';
    this.marcarCrearNuevo();
  }

  marcarCrearNuevo(): void {
    this.tipoNuevaEntidad = 'cliente';
    clearTimeout(this.sugerenciasTimer);
    // Si lo escrito ya coincide con un cliente registrado, no se permite crear uno nuevo.
    if (!this.puedeCrearCliente) {
      return;
    }
    this.listadoClientesAbierto = false;
    this.crearClienteAlGuardar = true;
    this.clienteSeleccionado = null;
    this.sugerencias = [];
    this.mostrarSugerencias = false;
    this.clienteAccionesVisibles = false;
    // Lo que el usuario escribió en el buscador pasa al nuevo cliente: los
    // nombres se separan en "Nombre" y "Apellido" usando el separador de espacios.
    // Si hay dos nombres y dos apellidos, se distribuyen correctamente.
    const nombreInicial = String(this.clienteBusqueda ?? '').trim();
    if (nombreInicial) {
      const { nombre, apellido } = dividirNombreParaAlta(nombreInicial);
      this.form.patchValue({ nombre, apellido });
    }
  }

  onNuevoClienteGuardado(cliente: Cliente): void {
    this.crearClienteAlGuardar = false;
    this.seleccionarCliente(cliente);
  }

  iniciales(nombre: string): string {
    return nombre.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  private calcularCargaTrabajo(): void {
    const ordenes = this.service.getAll();
    const conteos = new Map<number, { activos: number; total: number }>();

    for (const o of ordenes) {
      if (o.tecnicoId == null) continue;
      const actual = conteos.get(o.tecnicoId) ?? { activos: 0, total: 0 };
      actual.total++;
      if (!ESTADOS_TERMINALES.includes(o.estado)) actual.activos++;
      conteos.set(o.tecnicoId, actual);
    }

    const maxActivos = Math.max(1, ...Array.from(conteos.values()).map(c => c.activos));
    this.cargaPorTecnico = new Map(
      Array.from(conteos.entries()).map(([id, c]) => [
        id,
        { ...c, porcentaje: Math.round((c.activos / maxActivos) * 100) }
      ])
    );
  }

  cargaDe(tecnicoId: number): CargaTrabajo {
    return this.cargaPorTecnico.get(tecnicoId) ?? { activos: 0, total: 0, porcentaje: 0 };
  }

  /** Nombres válidos del desplegable "Recibido por" (personal + técnicos habilitados). */
  get opcionesRecibidoPor(): string[] {
    return [...this.nombresUsuariosActivos, ...this.tecnicosRecepcion.map(t => t.nombre)];
  }

  // ── Técnico search ────────────────────────────────────────

  onTecnicoFocus(): void {
    clearTimeout(this.sugerenciasTecnicoTimer);
    const q = this.tecnicoBusqueda.trim().toLowerCase();
    this.sugerenciasTecnicos = q.length < 1
      ? this.tecnicos
      : this.tecnicos.filter(t =>
          t.nombre.toLowerCase().includes(q) ||
          t.especialidades.some(e => e.toLowerCase().includes(q))
        );
    this.mostrarSugerenciasTecnicos = true;
  }

  onTecnicoInput(event: Event): void {
    this.tecnicoBusqueda = (event.target as HTMLInputElement).value;
    const q = this.tecnicoBusqueda.trim().toLowerCase();
    this.sugerenciasTecnicos = q.length < 1
      ? this.tecnicos
      : this.tecnicos.filter(t =>
          t.nombre.toLowerCase().includes(q) ||
          t.especialidades.some(e => e.toLowerCase().includes(q))
        );
    this.mostrarSugerenciasTecnicos = true;
  }

  ocultarSugerenciasTecnicos(): void {
    this.sugerenciasTecnicoTimer = setTimeout(() => {
      this.mostrarSugerenciasTecnicos = false;
    }, 200);
  }

  seleccionarTecnico(t: Tecnico): void {
    clearTimeout(this.sugerenciasTecnicoTimer);
    this.tecnicoSeleccionado = t;
    this.sugerenciasTecnicos = [];
    this.tecnicoBusqueda = '';
    this.mostrarSugerenciasTecnicos = false;
    this.form.patchValue({ tecnicoId: t.id });
    if (!this.form.value.reparadoPor) {
      this.form.patchValue({ reparadoPor: t.nombre });
    }
  }

  desvincularTecnico(): void {
    this.tecnicoSeleccionado = null;
    this.sugerenciasTecnicos = [];
    this.tecnicoBusqueda = '';
    this.mostrarSugerenciasTecnicos = false;
    this.form.patchValue({ tecnicoId: null });
  }

  /** Valida los importes que el usuario cargó: enteros y desde 100. */
  private validarImportesCarga(): boolean {
    const fv = this.form.getRawValue();
    const importes: { control: ImporteControl; valor: number | null; etiqueta: string }[] = [
      { control: 'costoEstimado', valor: fv.costoEstimado, etiqueta: 'El monto total' },
      { control: 'sena', valor: fv.sena, etiqueta: 'La seña' },
      { control: 'costoFinal', valor: fv.costoFinal, etiqueta: 'El costo final' }
    ];

    for (const importe of importes) {
      if (!this.importesTocados.has(importe.control) || importe.valor == null) continue;
      if (!Number.isInteger(importe.valor) || importe.valor < 100) {
        this.showToast('error', `${importe.etiqueta} debe ser un número entero de 100 o más.`);
        return false;
      }
    }
    return true;
  }

  // ── Submit ────────────────────────────────────────────────

  async onSubmit(): Promise<void> {
    await this.guardarOrden();
  }

  private controlesObligatoriosFaltantes(): string[] {
    const etiquetas: Record<string, string> = {
      tipoEquipo: 'Tipo de equipo',
      marca: 'Marca',
      falla: 'Falla a reparar',
      fechaEntrega: 'Fecha estimada de entrega'
    };
    return Object.keys(etiquetas).filter(nombre => this.form.get(nombre)?.invalid).map(nombre => etiquetas[nombre]);
  }

  private async guardarOrden(abrirPdf = false): Promise<void> {
    if (this.guardando) return;
    if (this.ordenBloqueada) return;
    this.formatearAccesorios();
    if (!this.validarImportesCarga()) return;
    if (!this.clienteSeleccionado && !unirNombreApellido(this.form.getRawValue().nombre, this.form.getRawValue().apellido)) {
      this.showToast('error', 'Filtrá o creá un cliente antes de guardar.');
      return;
    }
    const tecnicoRequerido = this.estadoActual !== 'Ingresada' && this.estadoActual !== 'Sin Reparación' && this.estadoActual !== 'Cancelada';
    if (tecnicoRequerido && !this.tecnicoSeleccionado) {
      this.showToast('error', 'Asigná un técnico antes de guardar.');
      return;
    }
    if (!this.form.getRawValue().fechaEntrega) {
      this.showToast('error', 'Elegí la fecha estimada de entrega en el almanaque.');
      return;
    }
    if (this.estadoActual === 'Presupuestada') {
      const fv = this.form.getRawValue();
      if (!fv.descripcionPresupuesto?.trim()) {
        this.showToast('error', 'Completá la descripción del presupuesto.');
        return;
      }
      if (fv.costoEstimado == null || fv.costoEstimado === '') {
        this.showToast('error', fv.soloPresupuesto
          ? 'Ingresá el valor del presupuesto.'
          : 'Ingresá el monto total del presupuesto.');
        return;
      }
      if (fv.soloPresupuesto && (fv.diasPresupuesto == null || fv.diasPresupuesto === '')) {
        this.showToast('error', 'Elegí los días de vigencia del presupuesto.');
        return;
      }
    }
    if (this.estadoActual === 'Cancelada' || this.estadoActual === 'Sin Reparación' || this.estadoActual === 'Abandonado') {
      if (!this.form.getRawValue().motivoCierre?.trim()) {
        this.showToast('error', 'Ingresá el motivo antes de guardar.');
        return;
      }
    }
    if (this.estadoActual === 'Lista para entregar' || this.estadoActual === 'Entregada') {
      if (!this.form.getRawValue().garantia?.trim()) {
        this.showToast('error', 'Ingresá el período de garantía antes de guardar.');
        return;
      }
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const faltantes = this.controlesObligatoriosFaltantes();
      this.showToast('error', faltantes.length
        ? `Completá los campos obligatorios: ${faltantes.join(', ')}.`
        : 'Revisá los campos obligatorios antes de guardar.');
      setTimeout(() => {
        this.cdr.detectChanges();
        if (typeof document === 'undefined') return;
        const primerError = document.querySelector('.form-page .input-error, .form-page .error-msg');
        primerError?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    const fv = this.form.getRawValue();
    // Al entregar el equipo la clave se borra: ahí ya no se pide.
    if (fv.tipoBloqueo === 'Contraseña' && this.estadoActual !== 'Entregada' && !String(fv.pin ?? '').trim()) {
      this.showToast('error', 'Ingresá la contraseña del equipo.');
      return;
    }

    if (!await this.edicion.puedeGuardar()) return;
    // El historial pudo crecer desde que se abrió la orden.
    const actual = this.modoEdicion ? this.service.getById(this.ordenId!) : undefined;
    if (actual) {
      this.ordenHistorial = actual.historial ?? [];
      this.estadoGuardado = actual.estado;
    }

    const tipoActual = String(fv.tipoEquipo === 'Otro' ? fv.tipoEquipoOtro : fv.tipoEquipo ?? '').trim();
    if (this.marcaBuscada) {
      await this.catalogo.agregarMarca(tipoActual, this.marcaBuscada);
    }
    if (this.modeloBuscado) {
      await this.catalogo.agregarModelo(tipoActual, this.marcaBuscada, this.modeloBuscado);
    }
    this.sincronizarCatalogo();

    const historialActualizado = this.modoEdicion
      ? [...this.ordenHistorial]
      : [this.buildHistorialEntry(null, 'Ingresada')];
    if (this.modoEdicion && this.estadoActual !== this.estadoGuardado) {
      historialActualizado.push(this.buildHistorialEntry(this.estadoGuardado, this.estadoActual));
    }

    const clienteId: number | undefined = this.clienteSeleccionado?.id;
    const c = this.clienteSeleccionado;
    const tipoEquipoFinal = fv.tipoEquipo === 'Otro'
      ? (fv.tipoEquipoOtro?.trim() || 'Otro')
      : fv.tipoEquipo;
    if (tipoEquipoFinal && tipoEquipoFinal !== 'Otro') {
      this.tiposEquipo = await this.tiposEquipoService.agregar(tipoEquipoFinal);
    }

    // Si el equipo se deriva a un técnico externo queda registrado para el
    // historial interno de tercerizados; los datos ya cargados se conservan.
    const ordenExistente = this.modoEdicion && this.ordenId != null
      ? this.service.getById(this.ordenId)
      : undefined;
    const datosAnteriores = ordenExistente?.datosTercerizado;
    const tecnicoExterno = this.tecnicoSeleccionado?.tipo === 'externo'
      ? this.tecnicoSeleccionado
      : undefined;
    const esTercerizado = !!tecnicoExterno
      || fv.estado === 'En Reparación Externa'
      || !!datosAnteriores;
    const datosTercerizado: DatosTercerizado | undefined = esTercerizado
      ? {
          tercerizadorId:          tecnicoExterno?.id ?? datosAnteriores?.tercerizadorId,
          fechaTercerizacion:      datosAnteriores?.fechaTercerizacion || hoyISO(),
          fechaIngreso:            datosAnteriores?.fechaIngreso || ordenExistente?.fecha || this.fechaHoy || hoyISO(),
          fechaEntregaCliente:     fv.estado === 'Entregada'
                                     ? (datosAnteriores?.fechaEntregaCliente || hoyISO())
                                     : datosAnteriores?.fechaEntregaCliente,
          garantiaTercero:         datosAnteriores?.garantiaTercero,
          garantiaEmpresa:         datosAnteriores?.garantiaEmpresa || fv.garantia || undefined,
          fechaGarantiaFin:        datosAnteriores?.fechaGarantiaFin,
          observaciones:           datosAnteriores?.observaciones
        }
      : undefined;

    const recargo = calcularRecargoUrgencia(
      fv.costoEstimado,
      !!fv.urgente,
      this.recargoUrgenciaTipo,
      this.recargoUrgenciaValor
    );

    const data: Omit<WorkOrder, 'id' | 'nro'> = {
      clienteId,
      estado:               fv.estado,
      fecha:                this.modoEdicion
                              ? (this.service.getById(this.ordenId!)?.fecha ?? this.fechaHoy)
                              : this.fechaHoy,
      nombre:               c ? c.nombre : unirNombreApellido(fv.nombre, fv.apellido),
      apellido:             c ? (c.apellido || dividirNombreCompleto(c.nombre).apellido || undefined)
                              : (String(fv.apellido ?? '').trim() || undefined),
      telefono:             c ? c.telefono  : fv.telefono,
      dni:                  fv.dni || undefined,
      domicilio:            c ? (c.domicilio ?? undefined) : (fv.domicilio || undefined),
      tipoEquipo:           tipoEquipoFinal,
      marca:                fv.marca,
      modelo:               fv.modelo || undefined,
      accesoriosHabilitados: !!fv.accesoriosHabilitados,
      accesorios:           fv.accesoriosHabilitados ? (fv.accesorios || undefined) : undefined,
      dejaSim:              fv.sinDejaSimSD ? false : (fv.dejaSim ?? false),
      dejaMicroSD:          fv.sinDejaSimSD ? false : (fv.dejaMicroSD ?? false),
      sinDejaSimSD:         !!fv.sinDejaSimSD,
      falla:                fv.falla,
      observaciones:        fv.sinObservacionesIngreso ? '' : (fv.observaciones || undefined),
      sinObservacionesIngreso: !!fv.sinObservacionesIngreso,
      fechaEntrega:         fv.fechaEntrega || undefined,
      fechaRetiro:          fv.estado === 'Entregada'
                              ? ((this.ordenId != null
                                    ? this.service.getById(this.ordenId)?.fechaRetiro
                                    : undefined) || hoyISO())
                              : undefined,
      tipoBloqueo:          fv.tipoBloqueo !== 'Sin bloqueo' ? fv.tipoBloqueo : undefined,
      tieneContrasena:      fv.tipoBloqueo === 'Contraseña' ? true : undefined,
      pin:                  (fv.pin || undefined),
      listaControl:         Object.keys(this.listaControl).length ? this.listaControl : undefined,
      soloPresupuesto:         !!fv.soloPresupuesto,
      diasPresupuesto:         fv.diasPresupuesto != null ? Number(fv.diasPresupuesto) : undefined,
      // Si se cobra el presupuesto, nunca se guarda como "sin costo" y se conserva el valor cargado.
      sinCostoPresupuesto:     !!fv.soloPresupuesto && !!fv.sinCosto && fv.politicaPresupuesto !== 'cobrar',
      politicaPresupuesto:     fv.politicaPresupuesto === 'noCobrar' ? 'noCobrar' : 'cobrar',
      presupuestoGeneral:      !!fv.soloPresupuesto && !!fv.presupuestoGeneral,
      // El monto escrito se conserva siempre, incluso si se emite "Sin costo".
      costoEstimado:           fv.costoEstimado != null ? Number(fv.costoEstimado) : undefined,
      montoTotal:              this.montoTotalCalculado,
      cobrarCostoMinimo:       !!fv.cobrarCostoMinimo,
      costoMinimoReparacion:   fv.cobrarCostoMinimo && Number.isFinite(this.costoMinimoReparacion)
                                 ? this.costoMinimoReparacion
                                 : 0,
      // La seña se asienta siempre (también en Presupuesto) para poder restarla.
      sena:                    fv.sena != null ? Number(fv.sena) : undefined,
      costoFinal:              fv.costoFinal != null ? Number(fv.costoFinal) : undefined,
      montoInicialReparacion:  this.costoMinimoReparacion,
      costoTotalCalculado:     this.costoTotal,
      presupuestoDescontado:   this.presupuestoDescontable,
      saldoPagar:              this.saldoPagar,
      observacionesFinales:    fv.observacionesFinales || undefined,
      garantia:                fv.garantia || undefined,
      descripcionPresupuesto:  fv.descripcionPresupuesto || undefined,
      motivoCierre:            fv.motivoCierre || undefined,
      tecnicoId:               this.tecnicoSeleccionado?.id,
      recibioPor:              fv.recibioPor || undefined,
      reparadoPor:             fv.reparadoPor || undefined,
      entregadoPor:            fv.entregadoPor || undefined,
      prioridad:               fv.prioridad || 'Normal',
      urgente:                 !!fv.urgente,
      precioBase:              recargo.precioBase,
      tipoRecargoUrgencia:     recargo.tipoRecargoUrgencia,
      valorRecargoUrgencia:    recargo.valorRecargoUrgencia,
      recargoUrgencia:         recargo.recargoUrgencia,
      totalFinal:              recargo.totalFinal,
      historial:               historialActualizado,
      datosTercerizado
    };

    this.guardando = true;
    try {
      let idGuardado = this.ordenId;
      if (this.modoEdicion && this.ordenId !== null) {
        await this.service.update(this.ordenId, data);
        this.showToast('success', 'Orden actualizada correctamente.');
      } else {
        idGuardado = (await this.service.save(data)).id;
        this.showToast('success', 'Orden creada correctamente.');
      }
      this.guardado = true;
      // Después de guardar se abre el remito si se registró el retiro; si no, la orden.
      setTimeout(() => {
        this.guardando = false;
        if (idGuardado == null) return;
        const destino = fv.estado === 'Entregada' && !abrirPdf ? 'remito' : 'imprimir';
        const queryParams = destino === 'remito'
          ? {}
          : (abrirPdf ? { pdf: '1' } : { preview: '1', guardado: '1' });
        this.router.navigate(['/ordenes', idGuardado, destino], { queryParams });
      }, 600);
    } catch (error) {
      this.guardando = false;
      this.showToast('error', mensajeDeError(error, 'No se pudo guardar la orden.'));
    }
  }

  onCancel(): void {
    this.router.navigate(['/ordenes']);
  }

  async imprimirOrden(): Promise<void> {
    // En una orden nueva todavía no hay id: primero se guarda para poder ver el comprobante.
    if (!this.modoEdicion || this.ordenId == null) {
      await this.guardarOrden();
      return;
    }
    this.router.navigate(['/ordenes', this.ordenId, 'imprimir']);
  }

  async guardarComoPDF(): Promise<void> {
    if (!this.modoEdicion || this.ordenId == null) {
      await this.guardarOrden(true);
      return;
    }
    this.router.navigate(['/ordenes', this.ordenId, 'imprimir'], { queryParams: { pdf: '1' } });
  }

  compartirWhatsApp(): void {
    if (!this.ordenId) return;
    const fv = this.form.getRawValue();
    const nombre = this.clienteSeleccionado?.nombre || unirNombreApellido(fv.nombre, fv.apellido) || 'cliente';
    const telefono = this.clienteSeleccionado?.telefono || fv.telefono;
    const base = `${window.location.protocol}//${window.location.host}`;
    const link = `${base}/seguimiento/${this.ordenId}`;
    const mensaje = `Hola ${nombre}, te compartimos el seguimiento de tu orden #${this.nroOrden}: ${link}`;
    window.open(linkWhatsApp(telefono, mensaje), '_blank');
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.avisos.mostrar(type, message);
  }
}
