import { AvisosService } from '../../../../core/ui/avisos.service';
import { ControlEdicion } from '../../../../core/services/novedades.service';
import { Component, HostListener, OnInit, inject } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { Cliente } from '../../../clientes-y-empresas/cliente.model';
import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';
import { ConfiguracionPresupuestoService } from '../../../work-order/configuracion-presupuesto.service';
import { TiposEquipoService } from '../../../work-order/tipos-equipo.service';
import { WorkOrder, WorkOrderService } from '../../../work-order/work-order.service';
import {
  formatearImporte as formatearImportes,
  formatearImporteEnCurso,
  normalizarImporte
} from '../../../../core/utils/importes.utils';
import { dividirNombreCompleto, nombresDePila, unirNombreApellido } from '../../../../core/utils/nombres.utils';
import { linkWhatsApp } from '../../../../core/utils/whatsapp.utils';
import { APP_ETIQUETA_COMERCIAL } from '../../../../core/version';
import {
  Presupuesto,
  PresupuestoItem,
  PresupuestoItemComponente,
  PresupuestoItemTipo
} from '../../presupuesto.model';
import { PresupuestoOrdenService } from '../../presupuesto-orden.service';
import { PresupuestosService } from '../../presupuestos.service';

type ImporteControl = 'costo' | 'valorPresupuestar';

/** Componentes habituales de una PC, listos para detallar al tildar "Venta de equipo nuevo". */
const COMPONENTES_PC: ReadonlyArray<{ nombre: string; placeholder: string }> = [
  { nombre: 'Procesador (CPU)', placeholder: 'Ej: Intel Core i5-12400' },
  { nombre: 'Motherboard', placeholder: 'Ej: B660M DDR4' },
  { nombre: 'Memoria RAM', placeholder: 'Ej: 16 GB (2x8) DDR4 3200 MHz' },
  { nombre: 'Almacenamiento', placeholder: 'Ej: SSD NVMe 512 GB' },
  { nombre: 'Placa de video (GPU)', placeholder: 'Ej: RTX 3060 12 GB' },
  { nombre: 'Fuente de alimentación', placeholder: 'Ej: 650 W 80 Plus Bronze' },
  { nombre: 'Gabinete', placeholder: 'Ej: ATX con ventiladores' },
  { nombre: 'Enfriamiento', placeholder: 'Ej: Cooler CPU + 2 fans' },
  { nombre: 'Sistema operativo', placeholder: 'Ej: Windows 11 Pro' },
  { nombre: 'Monitor', placeholder: 'Ej: 24" IPS Full HD' },
  { nombre: 'Teclado y mouse', placeholder: 'Ej: Combo inalámbrico' },
  { nombre: 'Otros componentes', placeholder: 'Ej: Cableado, adaptadores, etc.' }
];

@Component({
  standalone: false,
  selector: 'app-presupuesto-form',
  templateUrl: './presupuesto-form.component.html',
  styleUrls: ['./presupuesto-form.component.scss']
})
export class PresupuestoFormComponent implements OnInit {
  private readonly avisos = inject(AvisosService);
  readonly edicion = new ControlEdicion('presupuestos', 'este presupuesto');

  public readonly etiquetaComercial = APP_ETIQUETA_COMERCIAL;

  form!: FormGroup;
  id: number | null = null;
  nro = 0;
  clientes: Cliente[] = [];
  ordenes: WorkOrder[] = [];
  diasConfigurados: number[] = [];
  costoPorDefecto: number | null = null;
  private diasPorDefectoConfigurado = 30;
  private costoConfigurado: number | null = null;
  private sinCostoConfigurado = false;
  tiposEquipo: string[] = [];
  importeFocus: ImporteControl | null = null;
  mensaje = '';
  mensajeError = false;

  readonly estadosPresupuesto: Presupuesto['estado'][] = [
    'Pendiente', 'Presupuesto a confirmar', 'Aceptado', 'Rechazado'
  ];

  /** Desplegable de estado con el mismo patrón visual que la prioridad de las órdenes. */
  readonly estadoDescripciones: Record<Presupuesto['estado'], string> = {
    'Pendiente': 'Recién cargado, a la espera de revisión.',
    'Presupuesto a confirmar': 'Listo para enviar y confirmar con el cliente.',
    'Aceptado': 'El cliente aceptó el presupuesto.',
    'Rechazado': 'El cliente rechazó el presupuesto.'
  };

  estadoClass(estado?: Presupuesto['estado']): Record<string, boolean> {
    return {
      'pf-estado--pendiente': !estado || estado === 'Pendiente',
      'pf-estado--confirmar': estado === 'Presupuesto a confirmar',
      'pf-estado--aceptado': estado === 'Aceptado',
      'pf-estado--rechazado': estado === 'Rechazado'
    };
  }

  estadoDescripcion(estado: Presupuesto['estado']): string {
    return this.estadoDescripciones[estado];
  }

  toggleEstadoDropdown(): void {
    this.estadoDropdownOpen = !this.estadoDropdownOpen;
  }

  seleccionarEstado(estado: Presupuesto['estado']): void {
    this.cambiarEstado(estado);
    this.estadoDropdownOpen = false;
  }

  // Buscador de clientes, con el mismo estilo que Órdenes de trabajo.
  clienteBusqueda = '';
  clienteSugerencias: Cliente[] = [];
  clientesRegistrados: Cliente[] = [];
  listadoClientesAbierto = false;
  mostrarSugerenciasCliente = false;
  crearClienteNuevo = false;
  detalleGeneralAbierto = false;
  estadoDropdownOpen = false;
  private clientesTimer: any;

  // Buscador de órdenes por número (o por cliente).
  ordenBusqueda = '';
  ordenSugerencias: WorkOrder[] = [];
  mostrarSugerenciasOrden = false;
  private ordenesTimer: any;

  // Mini-formulario de productos, servicios y equipos.
  itemForm!: FormGroup;
  itemAbierto = false;
  itemTipo: PresupuestoItemTipo = 'Producto / servicio';
  itemPrecioTexto = '';

  // Desglose de componentes de cada línea (por ejemplo, las piezas de una PC).
  componenteForm!: FormGroup;
  componenteAbierto = false;
  componenteDestino: 'nuevo' | number = 'nuevo';
  componentePrecioTexto = '';

  // Detalle general de la PC/equipo nuevo: se despliega al elegir esa opción.
  readonly componentesPc = COMPONENTES_PC;
  preciosComponentesPc: string[] = [];

  private importeTexto: Partial<Record<ImporteControl, string>> = {};
  private importesTocados = new Set<ImporteControl>();
  private costoAnterior: number | null = null;

  constructor(
    private fb: FormBuilder,
    private service: PresupuestosService,
    private clientesService: ClientesYEmpresasService,
    private ordenesService: WorkOrderService,
    private configService: ConfiguracionPresupuestoService,
    private tiposEquipoService: TiposEquipoService,
    private presupuestoOrdenService: PresupuestoOrdenService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  get f() { return this.form.controls; }

  /** Indica que el presupuesto corresponde a la venta de un equipo nuevo. */
  get esVentaEquipo(): boolean {
    return !!this.f['tipoVentaEquipo']?.value
      || this.f['tipo']?.value === 'Venta de equipo nuevo';
  }

  /** Reparación y venta habilitan el detalle general; "Otro" tiene su propio detalle. */
  get permiteDetalleGeneral(): boolean {
    return !!this.f['tipoReparacion']?.value
      || !!this.f['tipoVentaEquipo']?.value
      || this.f['tipo']?.value === 'Reparación'
      || this.f['tipo']?.value === 'Venta de equipo nuevo';
  }

  /** La opción única «Otro / Presupuesto general» habilita su detalle. */
  get permiteOtro(): boolean {
    return !!this.f['tipoOtro']?.value
      || !!this.f['presupuestoGeneral']?.value
      || this.f['tipo']?.value === 'Otro';
  }

  /** Reparación o venta habilitan equipos, productos y servicios. */
  get permiteEquiposYServicios(): boolean {
    return this.permiteDetalleGeneral;
  }

  get etiquetaDetalleGeneral(): string {
    return 'Detalle/Concepto:';
  }

  /**
   * Hay un solo control de fecha: vive en la tarjeta activa. Al tildar
   * «Otro / Presupuesto general» ese control se muestra en esa tarjeta.
   */
  get fechaEntregaEnGeneral(): boolean {
    return !!this.f['presupuestoGeneral']?.value;
  }

  /** Los checks son cuadrados, pero solo puede quedar activa una opción. */
  onTipoCheckChange(tipo: Presupuesto['tipo']): void {
    this.form.patchValue({
      tipoReparacion: tipo === 'Reparación',
      tipoVentaEquipo: tipo === 'Venta de equipo nuevo',
      tipoOtro: tipo === 'Otro',
      presupuestoGeneral: tipo === 'Otro',
      tipo
    });
  }

  /** La tarjeta única activa Otro y Presupuesto general a la vez, o los retira. */
  onOtroGeneralChange(event: Event): void {
    const activo = (event.target as HTMLInputElement).checked;
    this.onTipoCheckChange(activo ? 'Otro' : 'Reparación');
  }

  /**
   * Clientes disponibles siempre actualizados: un cliente creado después de
   * abrir el formulario también debe poder vincularse desde una orden.
   */
  private clientesDisponibles(): Cliente[] {
    const guardados = this.clientesService.getAll().filter(c => c.activo !== false);
    const porId = new Map<number, Cliente>();
    [...this.clientes, ...guardados].forEach(c => porId.set(c.id, c));
    this.clientes = Array.from(porId.values());
    return this.clientes;
  }

  get clienteActual(): Cliente | undefined {
    const id = Number(this.f['clienteId']?.value);
    return id ? this.clientesDisponibles().find(c => c.id === id) : undefined;
  }

  /** `Empresa` si es empresa; `Cliente final` si es cliente particular. */
  get clienteEsEmpresa(): boolean {
    return this.clienteActual?.tipo === 'empresa';
  }

  get items(): FormArray {
    return this.form.get('items') as FormArray;
  }

  /** Desglose general de la PC/equipo nuevo, visible apenas se tilda la opción. */
  get componentesEquipo(): FormArray {
    return this.form.get('componentesEquipo') as FormArray;
  }

  /** Componentes cargados en el mini-formulario, antes de agregar la línea. */
  get componentesNuevos(): FormArray {
    return this.itemForm.get('componentes') as FormArray;
  }

  /** Componentes ya guardados en una línea del presupuesto. */
  componentesDeItem(index: number): FormArray {
    return this.items.at(index).get('componentes') as FormArray;
  }

  get subtotalItems(): number {
    return this.items.controls.reduce((total, control) => {
      const valor = Number(control.get('precio')?.value);
      return total + (Number.isFinite(valor) && valor > 0 ? valor : 0);
    }, 0);
  }

  /** Suma de los componentes generales del equipo nuevo. */
  get subtotalComponentesEquipo(): number {
    return this.subtotalDeComponentes(this.componentesEquipo);
  }

  /** Incluye el valor ya guardado aunque haya cambiado la configuración global. */
  get diasOpciones(): number[] {
    const valor = Number(this.form?.get('dias')?.value);
    return Array.from(new Set([
      ...this.diasConfigurados,
      ...(Number.isInteger(valor) && valor > 0 ? [valor] : [])
    ])).sort((a, b) => a - b);
  }

  get ordenVinculada(): WorkOrder | undefined {
    const id = Number(this.f['ordenId']?.value);
    return id ? this.ordenes.find(o => o.id === id) : undefined;
  }

  /** Órdenes del cliente elegido, incluidas las ingresadas como presupuesto. */
  get ordenesDelCliente(): WorkOrder[] {
    const id = Number(this.f['clienteId']?.value);
    if (!id) return this.ordenes;
    const cliente = this.clientesDisponibles().find(c => c.id === id);
    return this.ordenes.filter(o => !cliente || this.mismoCliente(cliente, o));
  }

  get clienteSeleccionadoNombre(): string {
    const id = Number(this.f['clienteId']?.value);
    return this.clientesDisponibles().find(c => c.id === id)?.nombre ?? '';
  }

  tipoOrdenLabel(orden: WorkOrder): string {
    return orden.soloPresupuesto === false ? 'Carga directa' : 'Presupuesto';
  }

  cambiarEstado(estado: Presupuesto['estado']): void {
    this.form.patchValue({ estado });
    this.mensaje = `Estado actualizado a «${estado}».`;
    this.mensajeError = false;
  }

  /** La fecha estimada solo se guarda cuando el usuario la habilita. */
  onFechaEntregaHabilitadaChange(): void {
    if (!this.f['fechaEntregaHabilitada'].value) {
      this.f['fechaEntrega'].setValue('');
      this.f['fechaEntrega'].markAsTouched();
    }
  }

  setFechaEntrega(fecha: string): void {
    this.f['fechaEntrega'].setValue(fecha);
    this.f['fechaEntrega'].markAsDirty();
    this.f['fechaEntrega'].markAsTouched();
  }

  ngOnInit(): void {
    const config = this.configService.get();
    this.diasConfigurados = config.dias;
    this.diasPorDefectoConfigurado = config.diasPorDefecto;
    this.costoConfigurado = config.costoPresupuesto;
    this.sinCostoConfigurado = config.sinCostoPresupuesto;
    this.costoPorDefecto = config.sinCostoPresupuesto ? 0 : (config.costoPresupuesto ?? 0);

    this.clientes = this.clientesService.getAll().filter(c => c.activo !== false);
    this.ordenes = this.ordenesService.getAll().sort((a, b) => b.nro - a.nro);
    this.tiposEquipo = this.tiposEquipoService.getAll();

    this.initForm(config.diasPorDefecto);
    this.fijarValorYVigenciaConfigurados();

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      const presupuesto = this.service.getById(id);
      if (!presupuesto) { this.router.navigate(['/presupuestos']); return; }
      this.id = presupuesto.id;
      this.nro = presupuesto.nro;
      this.patchForm(presupuesto);
      this.edicion.abrir(presupuesto.id);
      return;
    }

    const ordenId = Number(this.route.snapshot.queryParamMap.get('orden'));
    if (ordenId) {
      const orden = this.ordenesService.getById(ordenId);
      if (orden) this.aplicarOrden(orden);
      return;
    }

    const clienteId = Number(this.route.snapshot.queryParamMap.get('cliente'));
    if (clienteId) this.onClienteChange(clienteId);
  }

  private initForm(diasPorDefecto: number): void {
    const sinCosto = this.costoPorDefecto === 0;
    this.form = this.fb.group({
      fecha:             [this.service.hoy()],
      clienteId:         [null],
      ordenId:           [null],
      nombre:            ['', Validators.required],
      apellido:          [''],
      email:             [''],
      telefono:          [''],
      dni:               [''],
      domicilio:         [''],
      tipo:              ['Reparación' as Presupuesto['tipo']],
      tipoReparacion:    [true],
      tipoVentaEquipo:   [false],
      tipoOtro:          [false],
      consumidorFinal:   [false],
      presupuestoGeneral: [false],
      sinCosto:          [sinCosto],
      valorPresupuestar: [null],
      costo:             [sinCosto ? 0 : this.costoPorDefecto],
      dias:              [diasPorDefecto],
      politica:          [sinCosto ? 'noCobrar' : 'cobrar' as Presupuesto['politica']],
      fechaEntrega:         [''],
      fechaEntregaHabilitada: [false],
      detalleGeneral:    [''],
      detalleOtro:       [''],
      componentesEquipo: this.fb.array(COMPONENTES_PC.map(c => this.nuevaFilaComponentePc(c.nombre))),
      items:             this.fb.array([]),
      estado:            ['Pendiente' as Presupuesto['estado']]
    });

    this.preciosComponentesPc = this.componentesEquipo.controls.map(() => '');

    this.itemForm = this.fb.group({
      tipo:        ['Producto / servicio' as PresupuestoItemTipo],
      nombre:      [''],
      descripcion: [''],
      precio:      [0],
      equipo:      [''],
      marca:       [''],
      modelo:      [''],
      diagnostico: [''],
      componentes: this.fb.array([])
    });

    this.componenteForm = this.fb.group({
      nombre:  [''],
      detalle: [''],
      precio:  [0]
    });

    this.costoAnterior = sinCosto ? null : this.costoPorDefecto;
    if (this.f['costo'].value != null) {
      this.importeTexto.costo = this.formatearImporte(this.f['costo'].value);
    }
  }

  /** La modalidad "Con precio / Sin costo" siempre es elegible; el valor configurado es solo el inicial. */
  get puedeElegirModalidadPresupuesto(): boolean {
    return true;
  }

  /** El valor de Configuración es solo el inicial; el usuario puede editarlo libremente. */
  private fijarValorYVigenciaConfigurados(preservarSinCosto: boolean = false): void {
    // Si el usuario ya cargó un monto, no lo sobreescribimos con la configuración.
    if (this.importesTocados?.has('costo')) {
      this.bloquearValorYVigencia();
      return;
    }
    const sinCosto = preservarSinCosto
      ? !!this.f['sinCosto']?.value
      : (this.sinCostoConfigurado || (this.costoConfigurado ?? 0) <= 0);
    const costo = sinCosto ? 0 : (this.costoConfigurado ?? 0);
    this.form.patchValue({
      sinCosto,
      costo,
      valorPresupuestar: sinCosto ? null : costo,
      dias: this.diasPorDefectoConfigurado
    });
    this.costoAnterior = sinCosto ? null : (this.costoConfigurado ?? null);
    this.importeTexto.costo = sinCosto ? '' : this.formatearImporte(costo);
    this.bloquearValorYVigencia();
  }

  /** El importe queda editable; la vigencia se fija y la modalidad siempre se puede cambiar. */
  private bloquearValorYVigencia(): void {
    this.form.get('costo')?.enable({ emitEvent: false });
    this.form.get('dias')?.disable({ emitEvent: false });
    this.form.get('sinCosto')?.enable({ emitEvent: false });
  }

  /** Carga el desglose guardado o, si no hay, deja las filas generales de una PC. */
  private cargarComponentesEquipo(p: Presupuesto): void {
    const guardados = (p.items ?? [])
      .filter(item => item.tipo === 'Equipo')
      .flatMap(item => item.componentes ?? []);
    this.componentesEquipo.clear();
    if (guardados.length) {
      guardados.forEach(c => this.componentesEquipo.push(this.nuevaFilaComponentePc(c.nombre, c.detalle, c.precio)));
    } else {
      COMPONENTES_PC.forEach(c => this.componentesEquipo.push(this.nuevaFilaComponentePc(c.nombre)));
    }
    this.preciosComponentesPc = this.componentesEquipo.controls.map(control =>
      this.formatearImporte(Number(control.get('precio')?.value) || 0)
    );
  }

  private nuevaFilaComponentePc(nombre: string = '', detalle: string = '', precio: number = 0): FormGroup {
    return this.fb.group({ nombre: [nombre], detalle: [detalle], precio: [precio] });
  }

  /** Traslada el desglose general al item de equipo que se va a guardar. */
  private aplicarComponentesEquipo(items: PresupuestoItem[], detalle: string): PresupuestoItem[] {
    const componentes = (this.componentesEquipo.getRawValue() as PresupuestoItemComponente[])
      .map(c => ({
        nombre: String(c.nombre ?? '').trim(),
        detalle: String(c.detalle ?? '').trim(),
        precio: Number(c.precio) || 0
      }))
      .filter(c => !!c.nombre || !!c.detalle || c.precio > 0);
    if (!componentes.length) return items;

    const resultado = items.map(item => ({ ...item }));
    const indice = resultado.findIndex(item => item.tipo === 'Equipo');
    const subtotal = this.subtotalComponentesEquipo;
    if (indice >= 0) {
      resultado[indice].componentes = componentes;
      if (subtotal > 0) resultado[indice].precio = subtotal;
      return resultado;
    }

    resultado.unshift({
      tipo: 'Equipo',
      nombre: 'PC / equipo nuevo',
      descripcion: String(detalle ?? '').trim() || undefined,
      equipo: 'PC',
      precio: subtotal,
      componentes
    });
    return resultado;
  }

  private patchForm(p: Presupuesto): void {
    const otroGeneral = p.tipo === 'Otro' || !!p.presupuestoGeneral;
    const tipo: Presupuesto['tipo'] = otroGeneral ? 'Otro' : (p.tipo ?? 'Reparación');
    this.form.patchValue({
      fecha:            p.fecha,
      clienteId:        p.clienteId ?? null,
      ordenId:          p.ordenId ?? null,
      nombre:           p.nombre,
      apellido:         p.apellido ?? '',
      email:            p.email ?? '',
      telefono:         p.telefono ?? '',
      dni:              p.dni ?? '',
      domicilio:        p.domicilio ?? '',
      tipo,
      tipoReparacion:   tipo === 'Reparación',
      tipoVentaEquipo:  tipo === 'Venta de equipo nuevo',
      tipoOtro:         otroGeneral,
      consumidorFinal:  !!p.consumidorFinal,
      presupuestoGeneral: otroGeneral,
      sinCosto:         !!p.sinCosto,
      valorPresupuestar: p.valorPresupuestar ?? null,
      costo:            p.costo ?? null,
      dias:             p.dias || this.f['dias'].value,
      politica:         p.politica === 'noCobrar' ? 'noCobrar' : 'cobrar',
      fechaEntrega:        p.fechaEntrega ?? '',
      fechaEntregaHabilitada: !!p.fechaEntrega,
      detalleGeneral:   otroGeneral ? '' : (p.detalleGeneral ?? (p.detalle ?? '')),
      detalleOtro:      p.detalleOtro ?? (otroGeneral ? (p.detalle ?? '') : ''),
      estado:           p.estado ?? 'Pendiente'
    });
    this.detalleGeneralAbierto = !!String(this.f['detalleGeneral'].value ?? '').trim();
    this.items.clear();
    (p.items ?? []).forEach(item => this.items.push(this.nuevoItemGroup(item)));
    this.cargarComponentesEquipo(p);
    this.costoAnterior = p.sinCosto ? null : (p.costo ?? null);
    this.importeTexto.costo = this.formatearImporte(p.costo);
    this.importeTexto.valorPresupuestar = this.formatearImporte(p.valorPresupuestar);
    this.bloquearValorYVigencia();
  }

  /**
   * Vincula el presupuesto con una orden existente (de trabajo o tipo presupuesto)
   * y trae únicamente los datos personales del cliente; no modifica equipos,
   * productos, servicios, valores ni fechas.
   */
  aplicarOrden(orden: WorkOrder): void {
    const separado = dividirNombreCompleto(orden.nombre);
    const clientes = this.clientesDisponibles();
    const cliente = clientes.find(c => c.id === orden.clienteId)
      ?? clientes.find(c => this.mismoCliente(c, orden));
    const apellidoOrden = orden.apellido || separado.apellido;
    const datosCliente = cliente
      ? {
          nombre: nombresDePila(cliente.nombre, cliente.apellido),
          apellido: cliente.apellido || dividirNombreCompleto(cliente.nombre).apellido
        }
      : {
          nombre: nombresDePila(orden.nombre, orden.apellido) || separado.nombre,
          apellido: apellidoOrden
        };

    this.form.patchValue({
      clienteId: cliente?.id ?? orden.clienteId ?? null,
      ordenId:   orden.id,
      nombre:    datosCliente.nombre,
      apellido:  datosCliente.apellido || apellidoOrden,
      email:     cliente?.email ?? '',
      telefono:  cliente?.telefono ?? orden.telefono ?? '',
      dni:       orden.dni ?? '',
      domicilio: cliente?.domicilio ?? orden.domicilio ?? ''
    });

    this.clienteBusqueda = cliente?.nombre ?? [datosCliente.nombre, datosCliente.apellido].filter(Boolean).join(' ');
    this.crearClienteNuevo = false;
    this.mostrarSugerenciasCliente = false;
    this.mensaje = `Orden #${orden.nro} vinculada. Se cargaron los datos personales del cliente.`;
    this.mensajeError = false;
  }

  private mismoCliente(cliente: Cliente, orden: WorkOrder): boolean {
    if (orden.clienteId && cliente.id === orden.clienteId) return true;
    const nombreCliente = dividirNombreCompleto(cliente.nombre).nombre.toLocaleLowerCase('es');
    const nombreOrden = dividirNombreCompleto(orden.nombre).nombre.toLocaleLowerCase('es');
    return (!!cliente.telefono && cliente.telefono === orden.telefono)
      || (!orden.clienteId && nombreCliente === nombreOrden);
  }

  /**
   * Al vincular un cliente registrado se cargan exclusivamente sus datos
   * personales. Los equipos, productos, servicios y valores permanecen intactos.
   */
  onClienteChange(id: number | null): void {
    const cliente = this.clientesDisponibles().find(c => c.id === Number(id));
    if (!cliente) return;
    const separado = dividirNombreCompleto(cliente.nombre);
    const esEmpresa = cliente.tipo === 'empresa';
    this.form.patchValue({
      clienteId: cliente.id,
      // Cliente final: nombre + apellido; Empresa: razón social (sin apellido).
      nombre: esEmpresa ? (cliente.razonSocial?.trim() || cliente.nombre) : (cliente.nombres || nombresDePila(cliente.nombre, cliente.apellido)),
      apellido: esEmpresa ? '' : (cliente.apellido || separado.apellido),
      email: cliente.email ?? '',
      telefono: cliente.telefono ?? '',
      domicilio: cliente.domicilio ?? '',
      // CUIT para empresa; DNI si el cliente lo tiene.
      dni: esEmpresa ? (cliente.cuit ?? '') : (((cliente as Cliente & { dni?: string }).dni) ?? ''),
      consumidorFinal: !esEmpresa
    });
  }

  // ── Buscador moderno de clientes (igual que Órdenes de trabajo) ──

  onClienteFocus(): void {
    clearTimeout(this.clientesTimer);
    const q = this.clienteBusqueda.trim().toLowerCase();
    const clientes = this.clientesDisponibles();
    this.clienteSugerencias = q ? this.filtrarClientes(q) : clientes.slice(0, 6);
    this.mostrarSugerenciasCliente = true;
  }

  onClienteBusqueda(event: Event): void {
    this.clienteBusqueda = (event.target as HTMLInputElement).value;
    // No separar el listado: el buscador filtra la misma lista registrada.
    const q = this.clienteBusqueda.trim().toLowerCase();
    const clientes = this.clientesDisponibles();
    this.clienteSugerencias = q ? this.filtrarClientes(q) : clientes.slice(0, 6);
    this.mostrarSugerenciasCliente = !this.listadoClientesAbierto;
  }

  /** Clientes registrados del listado, filtrados por el mismo buscador. */
  get clientesRegistradosFiltrados(): Cliente[] {
    const q = this.clienteBusqueda.trim().toLowerCase();
    if (!q) return this.clientesRegistrados;
    return this.filtrarClientes(q);
  }

  /** Extrae el número de textos como "5", "#5" o "Cliente #5". */
  private numeroClienteDe(texto: string): number | null {
    const digitos = String(texto ?? '').replace(/\D/g, '');
    if (!digitos) return null;
    const numero = Number(digitos);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
  }

  /**
   * Busca y vincula un cliente registrado usando un único campo: admite nombre,
   * número de cliente (5, #5, Cliente #5), teléfono, DNI o email.
   */
  buscarCliente(): void {
    const texto = this.clienteBusqueda.trim();
    if (!texto) {
      this.mensaje = 'Ingrese el nombre, número, teléfono o email del cliente.';
      this.mensajeError = true;
      return;
    }
    const numero = this.numeroClienteDe(texto);
    const cliente = numero !== null && this.clientesDisponibles().some(c => c.id === numero)
      ? this.clientesDisponibles().find(c => c.id === numero)
      : this.filtrarClientes(texto)[0];

    if (!cliente) {
      this.mensaje = `No hay un cliente registrado que coincida con «${texto}».`;
      this.mensajeError = true;
      return;
    }
    this.seleccionarCliente(cliente);
    this.mensaje = `Cliente #${cliente.id} «${cliente.nombre}» vinculado. Continúe con los equipos, productos y servicios.`;
    this.mensajeError = false;
    setTimeout(() => document.querySelector('.pf-items')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  }

  private filtrarClientes(q: string): Cliente[] {
    const numero = this.numeroClienteDe(q);
    const texto = q.trim().toLocaleLowerCase('es');
    const digitos = texto.replace(/\D/g, '');
    return this.clientesDisponibles()
      .filter(c => {
        const dni = String((c as Cliente & { dni?: string }).dni ?? '').toLocaleLowerCase('es');
        return c.nombre.toLocaleLowerCase('es').includes(texto) ||
          (numero !== null && c.id === numero) ||
          (digitos.length > 0 && c.telefono.replace(/\D/g, '').includes(digitos)) ||
          c.email.toLocaleLowerCase('es').includes(texto) ||
          (dni.length > 0 && dni.includes(texto));
      })
      .slice(0, 6);
  }

  ocultarSugerenciasCliente(): void {
    this.clientesTimer = setTimeout(() => {
      this.mostrarSugerenciasCliente = false;
    }, 200);
  }

  /** Muestra el listado completo de clientes ya registrados en el sistema. */
  abrirListadoClientes(): void {
    clearTimeout(this.clientesTimer);
    this.clientesRegistrados = this.clientesDisponibles();
    this.listadoClientesAbierto = !this.listadoClientesAbierto;
    this.mostrarSugerenciasCliente = false;
    this.crearClienteNuevo = false;
  }

  elegirClienteRegistrado(cliente: Cliente): void {
    this.listadoClientesAbierto = false;
    this.seleccionarCliente(cliente);
  }

  seleccionarCliente(cliente: Cliente): void {
    clearTimeout(this.clientesTimer);
    this.form.patchValue({ clienteId: cliente.id });
    this.onClienteChange(cliente.id);
    this.clienteBusqueda = '';
    this.clienteSugerencias = [];
    this.listadoClientesAbierto = false;
    this.mostrarSugerenciasCliente = false;
    this.crearClienteNuevo = false;
    this.mensaje = `Cliente «${cliente.nombre}» vinculado al presupuesto.`;
    this.mensajeError = false;
  }

  desvincularCliente(): void {
    this.form.patchValue({ clienteId: null });
    this.clienteBusqueda = '';
    this.clienteSugerencias = [];
    this.listadoClientesAbierto = false;
    this.mostrarSugerenciasCliente = false;
    this.crearClienteNuevo = false;
  }

  marcarCrearCliente(): void {
    clearTimeout(this.clientesTimer);
    this.listadoClientesAbierto = false;
    const nombreInicial = String(this.clienteBusqueda ?? '').trim();
    this.form.patchValue({
      clienteId: null,
      nombre: nombreInicial,
      apellido: ''
    });
    this.crearClienteNuevo = true;
    this.clienteBusqueda = '';
    this.clienteSugerencias = [];
    this.mostrarSugerenciasCliente = false;
    // Los campos del nuevo cliente ya están en el formulario: los mostramos y enfocamos.
    setTimeout(() => {
      const campo = document.getElementById('pf-nombre') as HTMLInputElement | null;
      campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      campo?.focus();
    }, 0);
  }

  cancelarCrearCliente(): void {
    this.crearClienteNuevo = false;
    this.clienteBusqueda = '';
    this.clienteSugerencias = [];
    this.listadoClientesAbierto = false;
    this.mostrarSugerenciasCliente = false;
  }

  /** Vuelve al buscador de clientes, como en Órdenes de trabajo. */
  elegirClienteExistente(): void {
    this.cancelarCrearCliente();
    setTimeout(() => this.enfoqueCampo('pf-cliente-buscar', '.pf-cliente-search'), 0);
  }

  /** Vuelve al buscador de órdenes para asociar el cliente desde una orden. */
  usarClienteDeOrden(): void {
    this.cancelarCrearCliente();
    setTimeout(() => this.enfoqueCampo('pf-orden-buscar', '.pf-orden-search'), 0);
  }

  private enfoqueCampo(id: string, selector: string): void {
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (document.getElementById(id) as HTMLInputElement | null)?.focus();
  }

  iniciales(nombre: string): string {
    return String(nombre ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(parte => parte[0] ?? '')
      .join('')
      .toLocaleUpperCase('es');
  }

  // ── Equipos, productos y servicios ────────────────────────

  abrirItemForm(tipo: PresupuestoItemTipo): void {
    this.itemTipo = tipo;
    this.itemAbierto = true;
    this.itemPrecioTexto = '';
    this.componentesNuevos.clear();
    this.cerrarComponenteForm();
    this.itemForm.reset({ tipo, nombre: '', descripcion: '', precio: 0, equipo: '', marca: '', modelo: '', diagnostico: '' });
  }

  cerrarItemForm(): void {
    this.itemAbierto = false;
    this.itemPrecioTexto = '';
    this.cerrarComponenteForm();
  }

  onItemPrecioInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntes = (input.value.slice(0, cursor).match(/\d/g) ?? []).length;
    const alFinal = cursor === input.value.length;
    const texto = formatearImporteEnCurso(input.value);
    this.itemPrecioTexto = texto;
    input.value = texto;
    const posicion = alFinal ? texto.length : this.posicionPorDigitos(texto, digitosAntes);
    if (typeof input.setSelectionRange === 'function') input.setSelectionRange(posicion, posicion);
  }

  onItemPrecioBlur(event: Event): void {
    const valor = normalizarImporte(this.itemPrecioTexto);
    this.itemPrecioTexto = formatearImportes(valor);
    (event.target as HTMLInputElement).value = this.itemPrecioTexto;
  }

  /** Abre (o cierra) el campo de detalle general a grandes rasgos. */
  toggleDetalleGeneral(): void {
    this.detalleGeneralAbierto = !this.detalleGeneralAbierto;
    if (this.detalleGeneralAbierto) {
      setTimeout(() => this.enfoqueCampo('pf-detalle-general', '.pf-card'), 0);
    }
  }

  // ── Desglose general de la PC / equipo nuevo ──────────────

  agregarFilaComponentePc(): void {
    this.componentesEquipo.push(this.nuevaFilaComponentePc());
    this.preciosComponentesPc.push('');
  }

  eliminarFilaComponentePc(index: number): void {
    this.componentesEquipo.removeAt(index);
    this.preciosComponentesPc.splice(index, 1);
  }

  onComponentePcPrecioInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntes = (input.value.slice(0, cursor).match(/\d/g) ?? []).length;
    const alFinal = cursor === input.value.length;
    const texto = formatearImporteEnCurso(input.value);
    this.preciosComponentesPc[index] = texto;
    input.value = texto;
    const posicion = alFinal ? texto.length : this.posicionPorDigitos(texto, digitosAntes);
    if (typeof input.setSelectionRange === 'function') input.setSelectionRange(posicion, posicion);
  }

  onComponentePcPrecioBlur(index: number, event: Event): void {
    const valor = normalizarImporte(this.preciosComponentesPc[index]) ?? 0;
    const texto = this.formatearImporte(valor);
    this.preciosComponentesPc[index] = texto;
    (event.target as HTMLInputElement).value = texto;
    this.componentesEquipo.at(index).patchValue({ precio: valor });
  }

  // ── Componentes / desglose de cada línea ──────────────────

  abrirComponenteForm(destino: 'nuevo' | number): void {
    this.componenteDestino = destino;
    this.componenteAbierto = true;
    this.componentePrecioTexto = '';
    this.componenteForm.reset({ nombre: '', detalle: '', precio: 0 });
  }

  cerrarComponenteForm(): void {
    this.componenteAbierto = false;
    this.componentePrecioTexto = '';
  }

  onComponentePrecioInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntes = (input.value.slice(0, cursor).match(/\d/g) ?? []).length;
    const alFinal = cursor === input.value.length;
    const texto = formatearImporteEnCurso(input.value);
    this.componentePrecioTexto = texto;
    input.value = texto;
    const posicion = alFinal ? texto.length : this.posicionPorDigitos(texto, digitosAntes);
    if (typeof input.setSelectionRange === 'function') input.setSelectionRange(posicion, posicion);
  }

  onComponentePrecioBlur(event: Event): void {
    const valor = normalizarImporte(this.componentePrecioTexto);
    this.componentePrecioTexto = formatearImportes(valor);
    (event.target as HTMLInputElement).value = this.componentePrecioTexto;
  }

  agregarComponente(): void {
    const valor = this.componenteForm.getRawValue();
    const nombre = String(valor.nombre ?? '').trim();
    if (!nombre) {
      this.mensaje = 'Ingresá el nombre del componente.';
      this.mensajeError = true;
      return;
    }

    const precio = normalizarImporte(this.componentePrecioTexto) ?? 0;
    const componente: PresupuestoItemComponente = {
      nombre,
      detalle: String(valor.detalle ?? '').trim(),
      precio
    };
    const destino = this.componenteDestino === 'nuevo'
      ? this.componentesNuevos
      : this.componentesDeItem(this.componenteDestino as number);
    destino.push(this.nuevoComponenteGroup(componente));

    if (destino === this.componentesNuevos) {
      this.sincronizarPrecioItemFormDesdeComponentes();
    } else {
      this.sincronizarPrecioDesdeComponentes(this.items.at(this.componenteDestino as number) as FormGroup);
    }

    this.cerrarComponenteForm();
    this.mensaje = 'Componente agregado al desglose.';
    this.mensajeError = false;
  }

  eliminarComponente(destino: 'nuevo' | number, index: number): void {
    const array = destino === 'nuevo' ? this.componentesNuevos : this.componentesDeItem(destino as number);
    array.removeAt(index);
    if (destino === 'nuevo') {
      this.sincronizarPrecioItemFormDesdeComponentes();
    } else {
      this.sincronizarPrecioDesdeComponentes(this.items.at(destino as number) as FormGroup);
    }
  }

  subtotalDeComponentes(componentes: FormArray): number {
    return componentes.controls.reduce((total, control) => {
      const valor = Number(control.get('precio')?.value);
      return total + (Number.isFinite(valor) && valor > 0 ? valor : 0);
    }, 0);
  }

  private nuevoComponenteGroup(componente?: PresupuestoItemComponente): FormGroup {
    return this.fb.group({
      nombre:  [componente?.nombre ?? ''],
      detalle: [componente?.detalle ?? ''],
      precio:  [componente?.precio ?? 0]
    });
  }

  private sincronizarPrecioItemFormDesdeComponentes(): void {
    const subtotal = this.subtotalDeComponentes(this.componentesNuevos);
    if (subtotal <= 0) return;
    this.itemForm.patchValue({ precio: subtotal });
    this.itemPrecioTexto = this.formatearImporte(subtotal);
  }

  private sincronizarPrecioDesdeComponentes(item: FormGroup): void {
    const subtotal = this.subtotalDeComponentes(item.get('componentes') as FormArray);
    if (subtotal <= 0) return;
    item.patchValue({ precio: subtotal });
    this.sincronizarCostoConItems();
  }

  async agregarItem(): Promise<void> {
    const valor = this.itemForm.getRawValue();
    const precio = normalizarImporte(this.itemPrecioTexto);
    const esEquipo = valor.tipo === 'Equipo';
    const esOtro = valor.tipo === 'Otro';
    const nombre = String(valor.nombre ?? '').trim();
    const equipo = String(valor.equipo ?? '').trim();

    if (!esEquipo && !nombre) {
      this.mensaje = esOtro
        ? 'Ingresá el concepto a presupuestar.'
        : 'Ingresá el nombre del producto o servicio.';
      this.mensajeError = true;
      return;
    }
    if (esEquipo && !equipo) {
      this.mensaje = 'Ingresá o seleccioná el equipo a presupuestar.';
      this.mensajeError = true;
      return;
    }
    if (!Number.isFinite(precio) || precio < 0) {
      this.mensaje = 'Ingresá un precio válido para la línea.';
      this.mensajeError = true;
      return;
    }

    const diagnostico = String(valor.diagnostico ?? '').trim();
    const textoDiagnostico = diagnostico && !/^problema/i.test(diagnostico)
      ? `Problema: ${diagnostico}`
      : diagnostico;
    const detalleEquipo = String(valor.descripcion ?? '').trim();
    const componentes = this.componentesNuevos.getRawValue() as PresupuestoItemComponente[];
    const item: PresupuestoItem = esEquipo
      ? {
          tipo: 'Equipo',
          nombre: equipo,
          descripcion: [
            String(valor.marca ?? '').trim(),
            String(valor.modelo ?? '').trim(),
            this.esVentaEquipo ? detalleEquipo : textoDiagnostico
          ].filter(Boolean).join(' · '),
          precio,
          equipo,
          marca: String(valor.marca ?? '').trim(),
          modelo: String(valor.modelo ?? '').trim(),
          diagnostico: this.esVentaEquipo ? '' : diagnostico,
          componentes: componentes.length ? componentes : undefined
        }
      : {
          tipo: esOtro ? 'Otro' : 'Producto / servicio',
          nombre,
          descripcion: detalleEquipo,
          precio,
          componentes: componentes.length ? componentes : undefined
        };

    if (esEquipo && equipo && !this.tiposEquipo.some(t => t.toLocaleLowerCase('es') === equipo.toLocaleLowerCase('es'))) {
      this.tiposEquipo = await this.tiposEquipoService.agregar(equipo);
    }

    this.items.push(this.nuevoItemGroup(item));
    this.cerrarItemForm();
    this.sincronizarCostoConItems();
    this.mensaje = 'Línea agregada al detalle del presupuesto.';
    this.mensajeError = false;
  }

  eliminarItem(index: number): void {
    this.items.removeAt(index);
    this.sincronizarCostoConItems();
  }

  private nuevoItemGroup(item?: Partial<PresupuestoItem>): FormGroup {
    return this.fb.group({
      tipo:        [item?.tipo ?? 'Producto / servicio' as PresupuestoItemTipo],
      nombre:      [item?.nombre ?? ''],
      descripcion: [item?.descripcion ?? ''],
      precio:      [item?.precio ?? 0],
      equipo:      [item?.equipo ?? ''],
      marca:       [item?.marca ?? ''],
      modelo:      [item?.modelo ?? ''],
      diagnostico: [item?.diagnostico ?? ''],
      componentes: this.fb.array((item?.componentes ?? []).map(c => this.nuevoComponenteGroup(c)))
    });
  }

  private sincronizarCostoConItems(): void {
    if (this.f['sinCosto']?.value || this.f['costo']?.disabled) return;
    const subtotal = this.subtotalItems;
    if (subtotal <= 0) return;
    this.form.patchValue({ costo: subtotal });
    this.importeTexto.costo = this.formatearImporte(subtotal);
  }

  onOrdenChange(id: number | null): void {
    const orden = this.ordenes.find(o => o.id === Number(id));
    if (orden) this.aplicarOrden(orden);
  }

  // ── Buscador de órdenes por número ────────────────────────

  onOrdenFocus(): void {
    clearTimeout(this.ordenesTimer);
    const q = this.ordenBusqueda.trim().toLowerCase();
    this.ordenSugerencias = q ? this.filtrarOrdenes(q) : this.ordenesDelCliente.slice(0, 8);
    this.mostrarSugerenciasOrden = true;
  }

  onOrdenBusqueda(event: Event): void {
    this.ordenBusqueda = (event.target as HTMLInputElement).value;
    const q = this.ordenBusqueda.trim().toLowerCase();
    this.ordenSugerencias = q ? this.filtrarOrdenes(q) : this.ordenesDelCliente.slice(0, 8);
    this.mostrarSugerenciasOrden = true;
  }

  private filtrarOrdenes(q: string): WorkOrder[] {
    return this.ordenesDelCliente
      .filter(o =>
        String(o.nro).includes(q) ||
        (o.nombre ?? '').toLocaleLowerCase('es').includes(q) ||
        (o.tipoEquipo ?? '').toLocaleLowerCase('es').includes(q)
      )
      .slice(0, 8);
  }

  ocultarSugerenciasOrden(): void {
    this.ordenesTimer = setTimeout(() => {
      this.mostrarSugerenciasOrden = false;
    }, 200);
  }

  seleccionarOrden(orden: WorkOrder): void {
    clearTimeout(this.ordenesTimer);
    this.form.patchValue({ ordenId: orden.id });
    this.onOrdenChange(orden.id);
    this.ordenBusqueda = '';
    this.ordenSugerencias = [];
    this.mostrarSugerenciasOrden = false;
    this.crearClienteNuevo = false;
    this.clienteBusqueda = '';
  }

  desvincularOrden(): void {
    clearTimeout(this.ordenesTimer);
    this.form.patchValue({ ordenId: null });
    this.ordenBusqueda = '';
    this.ordenSugerencias = [];
    this.mostrarSugerenciasOrden = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const destino = event.target as HTMLElement;
    if (!destino?.closest('.pf-cliente-search')) this.mostrarSugerenciasCliente = false;
  }

  onSinCostoChange(sinCosto: boolean): void {
    this.form.patchValue({ sinCosto });
    if (sinCosto) {
      const actual = Number(this.f['costo']?.value);
      if (Number.isFinite(actual) && actual > 0) this.costoAnterior = actual;
      this.form.patchValue({
        costo: 0,
        valorPresupuestar: null,
        politica: 'noCobrar'
      });
      this.importeTexto.costo = '';
      return;
    }

    const valor = this.costoAnterior ?? this.costoConfigurado ?? 0;
    this.form.patchValue({
      costo: valor,
      valorPresupuestar: valor,
      politica: 'cobrar'
    });
    this.costoAnterior = valor;
    this.importeTexto.costo = this.formatearImporte(valor);
  }

  formatearImporte(valor: number | string | null | undefined): string {
    return formatearImportes(valor);
  }

  valorImporte(control: ImporteControl): string {
    return this.importeTexto[control] ?? this.formatearImporte(this.f[control].value);
  }

  onImporteInput(event: Event, control: ImporteControl): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntes = (input.value.slice(0, cursor).match(/\d/g) ?? []).length;
    const alFinal = cursor === input.value.length;
    const texto = formatearImporteEnCurso(input.value);

    this.importesTocados.add(control);
    this.importeTexto[control] = texto;
    const numero = normalizarImporte(texto);
    this.form.get(control)?.setValue(
      numero,
      { emitEvent: false, emitModelToViewChange: false }
    );
    // Recordar lo que escribió el usuario para restaurarlo al volver de "Sin costo".
    if (control === 'costo') this.costoAnterior = numero;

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

  onImporteBlur(event: Event, control: ImporteControl): void {
    const texto = this.formatearImporte(this.f[control].value);
    this.importeTexto[control] = texto;
    (event.target as HTMLInputElement).value = texto;
  }

  private async compartirPorWhatsApp(presupuesto: Presupuesto): Promise<void> {
    const nombre = unirNombreApellido(presupuesto.nombre, presupuesto.apellido ?? '') || 'cliente';
    const mensaje = this.service.mensajeParaCliente(presupuesto, nombre);
    await this.service.registrarEvento(presupuesto.id, 'Enviado por WhatsApp');
    window.open(linkWhatsApp(presupuesto.telefono, mensaje), '_blank');
  }

  /** Texto de respaldo para el listado y la conversión a orden de reparación. */
  private resumenItems(items: PresupuestoItem[]): string {
    return items
      .map(item => [String(item.nombre ?? '').trim(), String(item.descripcion ?? '').trim()]
        .filter(Boolean)
        .join(' — '))
      .filter(Boolean)
      .join('; ');
  }

  async guardar(imprimir: boolean = false, compartir: boolean = false): Promise<void> {
    this.mensaje = '';
    this.mensajeError = false;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.mensaje = 'Completá el nombre del cliente.';
      this.mensajeError = true;
      return;
    }

    if (!this.id) this.fijarValorYVigenciaConfigurados(true);
    const fv = this.form.getRawValue();
    const tipoSeleccionado: Presupuesto['tipo'] = fv.tipoVentaEquipo
      ? 'Venta de equipo nuevo'
      : fv.tipoOtro
        ? 'Otro'
        : fv.tipoReparacion
          ? 'Reparación'
          : fv.tipo || 'Reparación';
    const otroSeleccionado = !!fv.tipoOtro || tipoSeleccionado === 'Otro';
    if (otroSeleccionado && !String(fv.detalleOtro ?? '').trim()) {
      this.mensaje = 'Ingresá el detalle del concepto a presupuestar.';
      this.mensajeError = true;
      this.f['detalleOtro'].markAsTouched();
      return;
    }
    const sinCosto = !!fv.sinCosto;
    const costo = sinCosto ? 0 : Number(fv.costo);
    if (!sinCosto && (!Number.isFinite(costo) || costo < 0)) {
      this.mensaje = 'Ingresá un precio válido.';
      this.mensajeError = true;
      return;
    }
    const valorPresupuestar = sinCosto ? null : costo;

    const itemsGuardados = this.items.getRawValue() as PresupuestoItem[];
    const items = this.esVentaEquipo
      ? this.aplicarComponentesEquipo(itemsGuardados, this.resumenItems(itemsGuardados))
      : itemsGuardados;
    const detalleGeneral = this.permiteDetalleGeneral
      ? String(fv.detalleGeneral ?? '').trim()
      : '';
    const detalleOtro = otroSeleccionado ? String(fv.detalleOtro ?? '').trim() : '';
    const detalle = detalleGeneral || detalleOtro || this.resumenItems(items);

    if (!await this.edicion.puedeGuardar()) return;

    let clienteId = fv.clienteId ? Number(fv.clienteId) : undefined;
    if (this.crearClienteNuevo) {
      const telefono = String(fv.telefono ?? '').trim();
      if (!telefono) {
        this.mensaje = 'Ingresá el teléfono del nuevo cliente.';
        this.mensajeError = true;
        this.f['telefono'].markAsTouched();
        return;
      }
      const cliente = await this.clientesService.create({
        nombre: unirNombreApellido(String(fv.nombre).trim(), String(fv.apellido ?? '').trim()),
        email: String(fv.email ?? '').trim(),
        telefono,
        domicilio: String(fv.domicilio ?? '').trim() || undefined,
        activo: true
      });
      clienteId = cliente.id;
      // Si después falla el presupuesto, al reintentar no se vuelve a crear el cliente.
      this.form.patchValue({ clienteId }, { emitEvent: false });
      this.crearClienteNuevo = false;
      this.clientes = this.clientesService.getAll().filter(c => c.activo !== false);
    }

    const datos: Omit<Presupuesto, 'id' | 'nro'> = {
      fecha: fv.fecha || this.service.hoy(),
      clienteId,
      ordenId: fv.ordenId ? Number(fv.ordenId) : undefined,
      ordenNro: this.ordenVinculada?.nro,
      nombre: String(fv.nombre).trim(),
      apellido: String(fv.apellido ?? '').trim(),
      email: String(fv.email ?? '').trim(),
      telefono: String(fv.telefono ?? '').trim(),
      dni: String(fv.dni ?? '').trim(),
      domicilio: String(fv.domicilio ?? '').trim(),
      tipo: tipoSeleccionado,
      consumidorFinal: !!fv.consumidorFinal,
      presupuestoGeneral: otroSeleccionado,
      detalle,
      detalleGeneral: detalleGeneral || undefined,
      detalleOtro: detalleOtro || undefined,
      valorPresupuestar,
      items,
      soloPresupuesto: true,
      sinCosto,
      costo,
      dias: Number(fv.dias),
      fechaEntrega: fv.fechaEntregaHabilitada ? (fv.fechaEntrega ?? '') : '',
      politica: fv.politica,
      sena: null,
      estado: fv.estado
    };

    const esEdicion = !!this.id;
    const guardado = esEdicion
      ? await this.service.update(this.id!, datos)
      : await this.service.save(datos);
    if (esEdicion) {
      await this.service.registrarEvento(guardado.id, 'Presupuesto actualizado');
      // Si falla el paso siguiente, al reintentar no se toma lo propio como un cambio ajeno.
      this.edicion.abrir(guardado.id);
    }
    if (guardado.estado === 'Aceptado') {
      await this.presupuestoOrdenService.convertir(guardado);
    }
    this.avisos.mostrar('success', esEdicion ? `Presupuesto #${guardado.nro} actualizado.` : `Presupuesto #${guardado.nro} guardado.`);

    if (compartir) {
      await this.compartirPorWhatsApp(guardado);
    }
    if (imprimir || compartir) {
      this.router.navigate(
        ['/presupuestos', guardado.id, 'imprimir'],
        compartir && !imprimir ? undefined : { queryParams: { pdf: 1 } }
      );
      return;
    }
    this.router.navigate(['/presupuestos']);
  }

  cancelar(): void {
    this.router.navigate(['/presupuestos']);
  }
}
