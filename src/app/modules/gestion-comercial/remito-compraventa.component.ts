import { alHaberNovedades } from '../../core/services/novedades.service';
import { ConfirmacionService } from '../../core/ui/confirmacion.service';
import { AvisoComponent } from '../../core/ui/aviso.component';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FechaEntregaPickerComponent } from '../../core/components/fecha-entrega-picker/fecha-entrega-picker.component';
import { SelectModernoComponent, SelectModernoOption } from '../../shared/components/select-moderno/select-moderno.component';
import { ClientesYEmpresasModule } from '../clientes-y-empresas/clientes-y-empresas.module';

import { APP_EMPRESA, APP_ENCABEZADO_DOCUMENTO, APP_TELEFONO_CONTACTO } from '../../core/version';
import { CatalogoEquiposService } from '../../core/services/catalogo-equipos.service';
import { FirmaDigital, FirmaDigitalService } from '../../core/services/firma-digital.service';
import { LogoEmpresaService } from '../../core/services/logo-empresa.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfiguracionCompraventaService } from '../../core/services/configuracion-compraventa.service';
import { formatearImporte, formatearImporteEntero, formatearImporteEnCursoEntero, normalizarImporteEntero } from '../../core/utils/importes.utils';
import { formatearFechaDocumento, hoyISO } from '../../core/utils/fechas.utils';
import { linkWhatsApp } from '../../core/utils/whatsapp.utils';
import { canvasBlancoYNegro } from '../../core/utils/pdf.utils';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { RemitoCompraventa, RemitoCompraventaService } from './remito-compraventa.service';
import { NotaCredito } from '../notas-credito/nota-credito.model';
import { NotasCreditoService } from '../notas-credito/notas-credito.service';
import { TiposEquipoService } from '../work-order/tipos-equipo.service';
import { MarcasService } from '../work-order/marcas.service';
import { ModelosService } from '../work-order/modelos.service';
import { ClientesYEmpresasService } from '../clientes-y-empresas/clientes.service';
import { Cliente } from '../clientes-y-empresas/cliente.model';
import { DatosEmpresaCompraventa } from '../../core/services/configuracion-compraventa.service';
import { WorkOrder, WorkOrderService } from '../work-order/work-order.service';
import { dividirNombreCompleto } from '../../core/utils/nombres.utils';

@Component({
  selector: 'app-remito-compraventa',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AvisoComponent, FechaEntregaPickerComponent, SelectModernoComponent, ClientesYEmpresasModule],
  templateUrl: './remito-compraventa.component.html',
  styleUrls: ['./remito-compraventa.component.scss']
})
export class RemitoCompraventaComponent implements OnInit {
  private readonly confirmacion = inject(ConfirmacionService);

  readonly empresa = APP_EMPRESA;
  readonly encabezadoDocumento = APP_ENCABEZADO_DOCUMENTO;
  readonly telefonoContacto = APP_TELEFONO_CONTACTO;

  documento: 'remito' | 'notaCredito' = 'remito';
  remitos: RemitoCompraventa[] = [];
  notas: NotaCredito[] = [];
  notaFormulario: any = {};
  notaEditando: number | null = null;
  tiposEquipo: string[] = [];
  marcas: string[] = [];
  modelos: string[] = [];
  tipoDropdownOpen = false;
  marcaDropdownOpen = false;
  modeloDropdownOpen = false;
  tipoBusqueda = '';
  marcaBusqueda = '';
  modeloBusqueda = '';
  formulario: any = {};
  editando: number | null = null;
  imprimiendo: RemitoCompraventa | null = null;
  mensaje = '';
  mensajeError = false;
  generandoPdf = false;

  // ── Vinculación con cliente registrado u orden de trabajo ──
  vinculoDestino: 'comprador' | 'vendedor' | 'nota' = 'comprador';
  vinculoModoComprador: 'cliente' | 'orden' | null = null;
  vinculoModoVendedor: 'cliente' | 'orden' | null = null;
  vinculoModoNota: 'cliente' | 'orden' | null = null;
  vinculoBusqueda = '';
  clientesDisponibles: Cliente[] = [];
  ordenesDisponibles: WorkOrder[] = [];
  vinculoClienteComprador: Cliente | null = null;
  vinculoOrdenComprador: WorkOrder | null = null;
  vinculoClienteVendedor: Cliente | null = null;
  vinculoOrdenVendedor: WorkOrder | null = null;
  vinculoClienteNota: Cliente | null = null;
  vinculoOrdenNota: WorkOrder | null = null;

  // ── Entidades: IT Solutions - Softwere y clientes/empresas registradas ──
  entidadesRegistradas: Cliente[] = [];
  empresaCompradorId: number | 'it' | '' = '';
  empresaVendedorId: number | 'it' | '' = '';
  empresaNotaId: number | 'it' | '' = '';

  // ── Alta rápida de cliente/empresa desde cada bloque ──
  creandoEntidad: 'comprador' | 'vendedor' | 'nota' | null = null;
  tipoNuevaEntidad: 'cliente' | 'empresa' = 'cliente';

  get empresasOptions(): SelectModernoOption[] {
    const empresas = this.entidadesRegistradas
      .filter(e => e.tipo === 'empresa')
      .map(e => ({ value: e.id, label: e.razonSocial || e.nombre, icon: 'business' }));
    const clientes = this.entidadesRegistradas
      .filter(e => e.tipo !== 'empresa')
      .map(e => ({ value: e.id, label: e.nombre, icon: 'person' }));

    return [
      { value: '', label: '— Elegir empresa —', icon: 'business' },
      ...empresas,
      { value: 'it', label: this.config.get().empresa.razonSocial || 'IT Solutions - Softwere', icon: 'business' },
      ...clientes
    ];
  }

  constructor(
    private service: RemitoCompraventaService,
    private config: ConfiguracionCompraventaService,
    private firmaService: FirmaDigitalService,
    private logoService: LogoEmpresaService,
    private authService: AuthService,
    private tiposEquipoService: TiposEquipoService,
    private marcasService: MarcasService,
    private modelosService: ModelosService,
    private catalogo: CatalogoEquiposService,
    private notasService: NotasCreditoService,
    private clientesService: ClientesYEmpresasService,
    private ordenesService: WorkOrderService,
    private router: Router
  ) {
    alHaberNovedades(() => {
      this.cargar();
      this.cargarNotas();
      this.cargarClientesYOrdenes();
    });
  }

  ngOnInit(): void {
    this.cargarCatalogos();
    this.cargar();
    this.cargarNotas();
    this.cargarClientesYOrdenes();
    this.entidadesRegistradas = this.clientesService.getAll()
      .filter(c => c.activo !== false);
    this.nuevo();
    this.nuevaNota();
  }

  private cargarClientesYOrdenes(): void {
    this.clientesDisponibles = this.clientesService.getAll().filter(c => c.activo !== false);
    this.ordenesDisponibles = this.ordenesService.getAll()
      .filter(o => !!o.nombre?.trim())
      .sort((a, b) => b.nro - a.nro);
  }

  cargarNotas(): void {
    this.notas = this.notasService.getAll();
  }

  cambiarDocumento(valor: 'remito' | 'notaCredito'): void {
    this.documento = valor;
    this.imprimiendo = null;
    this.mensaje = '';
    this.mensajeError = false;
    this.cerrarVinculo();
  }

  // ── Vinculación: clientes y órdenes ──────────────────────

  get clientesFiltrados(): Cliente[] {
    const q = this.vinculoBusqueda.trim().toLowerCase().replace(/[\s\-\.]/g, '');
    if (!q) return this.clientesDisponibles.slice(0, 12);
    return this.clientesDisponibles.filter(c => {
      const campos = [c.nombre, c.razonSocial, c.contacto, String(c.id), c.telefono, c.email, c.cuit, (c as any).dni]
        .map(v => String(v ?? '').toLowerCase().replace(/[\s\-\.]/g, ''));
      return campos.some(v => v.includes(q));
    }).slice(0, 20);
  }

  get ordenesFiltradas(): WorkOrder[] {
    const q = this.vinculoBusqueda.trim().toLowerCase().replace(/[\s\-\.]/g, '');
    if (!q) return this.ordenesDisponibles.slice(0, 12);
    return this.ordenesDisponibles.filter(o => {
      const campos = [o.nombre, o.apellido, o.telefono, o.dni, o.domicilio, `#${o.nro}`, String(o.nro), String(o.clienteId ?? '')]
        .map(v => String(v ?? '').toLowerCase().replace(/[\s\-\.]/g, ''));
      return campos.some(v => v.includes(q));
    }).slice(0, 20);
  }

  get vinculoModo(): 'cliente' | 'orden' | null {
    return this.vinculoDestino === 'vendedor' ? this.vinculoModoVendedor
      : this.vinculoDestino === 'nota' ? this.vinculoModoNota
      : this.vinculoModoComprador;
  }

  set vinculoModo(valor: 'cliente' | 'orden' | null) {
    if (this.vinculoDestino === 'vendedor') this.vinculoModoVendedor = valor;
    else if (this.vinculoDestino === 'nota') this.vinculoModoNota = valor;
    else this.vinculoModoComprador = valor;
  }

  abrirVinculo(destino: 'comprador' | 'vendedor' | 'nota', modo: 'cliente' | 'orden'): void {
    this.vinculoDestino = destino;
    const actual = this.vinculoModo;
    this.vinculoModo = actual === modo ? null : modo;
    this.vinculoBusqueda = '';
  }

  cerrarVinculo(): void {
    this.vinculoModo = null;
    this.vinculoBusqueda = '';
  }

  private clienteDelDestino(): Cliente | null {
    return this.vinculoDestino === 'vendedor' ? this.vinculoClienteVendedor
      : this.vinculoDestino === 'nota' ? this.vinculoClienteNota
      : this.vinculoClienteComprador;
  }

  private ordenDelDestino(): WorkOrder | null {
    return this.vinculoDestino === 'vendedor' ? this.vinculoOrdenVendedor
      : this.vinculoDestino === 'nota' ? this.vinculoOrdenNota
      : this.vinculoOrdenComprador;
  }

  private setClienteDestino(c: Cliente | null): void {
    if (this.vinculoDestino === 'vendedor') { this.vinculoClienteVendedor = c; this.vinculoOrdenVendedor = null; }
    else if (this.vinculoDestino === 'nota') { this.vinculoClienteNota = c; this.vinculoOrdenNota = null; }
    else { this.vinculoClienteComprador = c; this.vinculoOrdenComprador = null; }
  }

  private setOrdenDestino(o: WorkOrder | null): void {
    if (this.vinculoDestino === 'vendedor') { this.vinculoOrdenVendedor = o; this.vinculoClienteVendedor = null; }
    else if (this.vinculoDestino === 'nota') { this.vinculoOrdenNota = o; this.vinculoClienteNota = null; }
    else { this.vinculoOrdenComprador = o; this.vinculoClienteComprador = null; }
  }

  vinculoActivoEn(destino: 'comprador' | 'vendedor' | 'nota'): boolean {
    if (destino === 'vendedor') return !!this.vinculoClienteVendedor || !!this.vinculoOrdenVendedor;
    if (destino === 'nota') return !!this.vinculoClienteNota || !!this.vinculoOrdenNota;
    return !!this.vinculoClienteComprador || !!this.vinculoOrdenComprador;
  }

  vinculoEtiquetaEn(destino: 'comprador' | 'vendedor' | 'nota'): string {
    const cliente = destino === 'vendedor' ? this.vinculoClienteVendedor
      : destino === 'nota' ? this.vinculoClienteNota : this.vinculoClienteComprador;
    const orden = destino === 'vendedor' ? this.vinculoOrdenVendedor
      : destino === 'nota' ? this.vinculoOrdenNota : this.vinculoOrdenComprador;
    if (cliente) {
      const nombre = cliente.tipo === 'empresa' ? (cliente.razonSocial || cliente.nombre) : cliente.nombre;
      return `${nombre} · ${cliente.tipo === 'empresa' ? 'Empresa' : 'Cliente'} #${cliente.id}`;
    }
    if (orden) return `${orden.nombre} · Orden #${orden.nro}`;
    return '';
  }

  /** Autorellena comprador/vendedor (remito) o "Para" (nota) según la operación. */
  private aplicarDatosVinculados(datos: {
    nombre: string; apellido: string; dni: string; telefono: string;
    email: string; domicilio: string; esEmpresa: boolean; razonSocial: string;
    cuit: string; contacto: string;
  }): void {
    if (this.vinculoDestino === 'nota' || this.documento === 'notaCredito') {
      this.notaFormulario.para = datos.esEmpresa ? (datos.razonSocial || datos.nombre) : `${datos.nombre} ${datos.apellido}`.trim();
      this.notaFormulario.telefono = datos.telefono;
      this.mensaje = 'Nota vinculada al cliente seleccionado.';
      this.mensajeError = false;
      return;
    }

    const prefijo = this.vinculoDestino;
    this.formulario[`${prefijo}Tipo`] = datos.esEmpresa ? 'empresa' : 'persona';
    if (datos.esEmpresa) {
      this.formulario[`${prefijo}RazonSocial`] = datos.razonSocial || datos.nombre;
      this.formulario[`${prefijo}Cuit`] = datos.cuit;
      this.formulario[`${prefijo}Contacto`] = datos.contacto || datos.nombre;
    } else {
      this.formulario[`${prefijo}Nombre`] = datos.nombre;
      this.formulario[`${prefijo}Apellido`] = datos.apellido;
      this.formulario[`${prefijo}Dni`] = datos.dni;
    }
    this.formulario[`${prefijo}Telefono`] = datos.telefono;
    this.formulario[`${prefijo}Email`] = datos.email;
    this.formulario[`${prefijo}Domicilio`] = datos.domicilio;
    this.mensaje = `${prefijo === 'comprador' ? 'Comprador' : 'Vendedor'} cargado desde el cliente vinculado.`;
    this.mensajeError = false;
  }

  seleccionarClienteVinculado(c: Cliente): void {
    this.setClienteDestino(c);
    const separado = dividirNombreCompleto(c.nombre);
    const esEmpresa = c.tipo === 'empresa';
    this.aplicarDatosVinculados({
      nombre: esEmpresa ? (c.razonSocial || c.nombre) : separado.nombre,
      apellido: esEmpresa ? '' : separado.apellido,
      dni: esEmpresa ? (c.cuit || '') : String((c as any).dni ?? ''),
      telefono: c.telefono || '',
      email: c.email || '',
      domicilio: c.domicilio || '',
      esEmpresa,
      razonSocial: c.razonSocial || c.nombre,
      cuit: c.cuit || '',
      contacto: c.contacto || ''
    });
    this.cerrarVinculo();
  }

  seleccionarOrdenVinculada(o: WorkOrder): void {
    this.setOrdenDestino(o);
    const cliente = o.clienteId ? this.clientesDisponibles.find(c => c.id === o.clienteId) : undefined;
    const separado = dividirNombreCompleto(o.nombre);
    const esEmpresa = cliente?.tipo === 'empresa';
    this.aplicarDatosVinculados({
      nombre: esEmpresa ? (cliente!.razonSocial || cliente!.nombre) : separado.nombre,
      apellido: esEmpresa ? '' : (o.apellido || separado.apellido),
      dni: esEmpresa ? (cliente!.cuit || '') : String(o.dni ?? (cliente as any)?.dni ?? ''),
      telefono: o.telefono || cliente?.telefono || '',
      email: cliente?.email || '',
      domicilio: o.domicilio || cliente?.domicilio || '',
      esEmpresa,
      razonSocial: cliente?.razonSocial || o.nombre,
      cuit: cliente?.cuit || '',
      contacto: cliente?.contacto || o.nombre
    });
    this.cerrarVinculo();
  }

  desvincularCliente(destino: 'comprador' | 'vendedor' | 'nota' = 'comprador'): void {
    this.desvincularSinMensaje(destino);
    this.mensaje = 'Vinculación quitada. Podés editar los datos manualmente.';
    this.mensajeError = false;
  }

  private desvincularSinMensaje(destino: 'comprador' | 'vendedor' | 'nota' = 'comprador'): void {
    if (destino === 'vendedor') { this.vinculoClienteVendedor = null; this.vinculoOrdenVendedor = null; }
    else if (destino === 'nota') { this.vinculoClienteNota = null; this.vinculoOrdenNota = null; }
    else { this.vinculoClienteComprador = null; this.vinculoOrdenComprador = null; }
    this.cerrarVinculo();
  }

  nuevaNota(): void {
    this.notaEditando = null;
    this.creandoEntidad = null;
    this.empresaNotaId = '';
    if (this.documento === 'notaCredito') this.desvincularSinMensaje();
    this.notaFormulario = {
      fecha: this.notasService.hoy(),
      para: '',
      telefono: '',
      concepto: '',
      valor: null,
      validezHasta: '',
      emitidoPor: 'IT Solutions Software'
    };
  }

  private cargarCatalogos(): void {
    this.tiposEquipo = this.tiposEquipoService.getAll();
    this.sincronizarCatalogo();
  }

  /** Refresca marcas y modelos según el tipo y la marca actuales del remito. */
  sincronizarCatalogo(): void {
    const tipo = String(this.formulario?.tipoEquipo ?? '').trim();
    const marca = String(this.formulario?.marca ?? '').trim();
    this.marcas = this.catalogo.getMarcas(tipo);
    this.modelos = this.catalogo.getModelos(tipo, marca);
  }

  cargar(): void {
    this.remitos = this.service.getAll();
  }

  /** Datos de IT Solutions desde Configuración. */
  private datosItSolutions(): DatosEmpresaCompraventa {
    return this.config.get().empresa;
  }

  /** Aplica los datos de la empresa elegida al comprador o al vendedor. */
  private aplicarEmpresa(datos: DatosEmpresaCompraventa, destino: 'comprador' | 'vendedor'): void {
    const p = destino;
    this.formulario[`${p}Tipo`] = 'empresa';
    this.formulario[`${p}RazonSocial`] = datos.razonSocial;
    this.formulario[`${p}Cuit`] = datos.cuit;
    this.formulario[`${p}Contacto`] = datos.contacto;
    this.formulario[`${p}Telefono`] = datos.telefono;
    this.formulario[`${p}Email`] = datos.email;
    this.formulario[`${p}Domicilio`] = datos.domicilio;
  }

  /** Resuelve los datos según la opción elegida ('it' o id de empresa registrada). */
  private datosDeEmpresa(valor: number | 'it' | ''): DatosEmpresaCompraventa | null {
    if (valor === 'it') return this.datosItSolutions();
    if (typeof valor === 'number') {
      const c = this.entidadesRegistradas.find(e => e.id === valor);
      if (c) {
        return {
          razonSocial: c.tipo === 'empresa' ? (c.razonSocial || c.nombre) : c.nombre,
          cuit: c.tipo === 'empresa' ? (c.cuit || '') : String((c as any).dni ?? ''),
          contacto: c.tipo === 'empresa'
            ? (c.contacto || '')
            : [c.nombre, (c as any).apellido].filter(Boolean).join(' '),
          telefono: c.telefono || '',
          email: c.email || '',
          domicilio: c.domicilio || ''
        };
      }
    }
    return null;
  }

  /** Vincula el comprador desde un cliente/empresa ya registrada. */
  onEmpresaCompradorChange(): void {
    const datos = this.datosDeEmpresa(this.empresaCompradorId);
    if (!datos) return;
    this.aplicarEmpresa(datos, 'comprador');
    this.mensaje = `Comprador vinculado: ${datos.razonSocial}.`;
    this.mensajeError = false;
  }

  /** Vincula el vendedor desde un cliente/empresa ya registrada. */
  onEmpresaVendedorChange(): void {
    const datos = this.datosDeEmpresa(this.empresaVendedorId);
    if (!datos) return;
    this.aplicarEmpresa(datos, 'vendedor');
    this.mensaje = `Vendedor vinculado: ${datos.razonSocial}.`;
    this.mensajeError = false;
  }

  onEmpresaNotaChange(): void {
    const datos = this.datosDeEmpresa(this.empresaNotaId);
    if (!datos) return;
    this.notaFormulario.para = datos.razonSocial;
    this.notaFormulario.telefono = datos.telefono;
    this.mensaje = `Datos de ${datos.razonSocial} cargados automáticamente.`;
    this.mensajeError = false;
  }

  /** Abre el formulario de alta rápida para el bloque indicado. */
  crearEntidad(destino: 'comprador' | 'vendedor' | 'nota', tipo: 'cliente' | 'empresa'): void {
    this.vinculoDestino = destino;
    this.cerrarVinculo();
    this.tipoNuevaEntidad = tipo;
    this.creandoEntidad = destino;
  }

  /** Carga la entidad recién creada en el bloque correspondiente. */
  onEntidadCreada(cliente: Cliente): void {
    const destino = this.creandoEntidad ?? 'comprador';
    this.entidadesRegistradas = this.clientesService.getAll();
    this.creandoEntidad = null;

    if (destino === 'nota') {
      this.notaFormulario.para = cliente.razonSocial || cliente.nombre;
      this.notaFormulario.telefono = cliente.telefono || '';
      this.empresaNotaId = cliente.id;
      this.vinculoClienteNota = cliente;
    } else {
      const datos: DatosEmpresaCompraventa = {
        razonSocial: cliente.tipo === 'empresa' ? (cliente.razonSocial || cliente.nombre) : cliente.nombre,
        cuit: cliente.tipo === 'empresa' ? (cliente.cuit || '') : String((cliente as any).dni ?? ''),
        contacto: cliente.tipo === 'empresa' ? (cliente.contacto || '') : cliente.nombre,
        telefono: cliente.telefono || '',
        email: cliente.email || '',
        domicilio: cliente.domicilio || ''
      };
      this.aplicarEmpresa(datos, destino);
      if (destino === 'comprador') {
        this.empresaCompradorId = cliente.id;
        this.vinculoClienteComprador = cliente;
      } else {
        this.empresaVendedorId = cliente.id;
        this.vinculoClienteVendedor = cliente;
      }
    }
    this.mensaje = `${cliente.razonSocial || cliente.nombre} agregado y vinculado.`;
    this.mensajeError = false;
  }

  nuevo(): void {
    this.editando = null;
    this.creandoEntidad = null;
    this.empresaCompradorId = '';
    this.empresaVendedorId = '';
    if (this.documento === 'remito') this.desvincularSinMensaje();
    this.formulario = {
      fecha: hoyISO(),
      operacion: 'venta',
      compradorTipo: 'persona',
      compradorNombre: '',
      compradorApellido: '',
      compradorDni: '',
      compradorRazonSocial: '',
      compradorCuit: '',
      compradorContacto: '',
      compradorTelefono: '',
      compradorEmail: '',
      compradorDomicilio: '',
      vendedorTipo: 'empresa',
      vendedorRazonSocial: '',
      vendedorCuit: '',
      vendedorContacto: '',
      vendedorNombre: '',
      vendedorApellido: '',
      vendedorDni: '',
      vendedorTelefono: this.telefonoContacto,
      vendedorEmail: '',
      vendedorDomicilio: '',
      tipoEquipo: '',
      marca: '',
      modelo: '',
      serieImei: '',
      monto: null,
      detalle: '',
      politica: this.config.get().politica,
      emitidoPorNombre: this.authService.getCurrentUser()
    };
    this.mensaje = '';
    this.mensajeError = false;
    this.sincronizarCatalogo();
  }

  editar(r: RemitoCompraventa): void {
    this.desvincularSinMensaje();
    this.editando = r.id;
    this.formulario = {
      ...r,
      operacion: r.operacion ?? 'venta',
      compradorTipo: r.compradorTipo ?? (r.apellido || r.dni ? 'persona' : 'empresa'),
      compradorNombre: r.compradorNombre ?? r.nombre ?? '',
      compradorApellido: r.compradorApellido ?? r.apellido ?? '',
      compradorDni: r.compradorDni ?? r.dni ?? '',
      compradorRazonSocial: r.compradorRazonSocial ?? r.nombre ?? '',
      compradorCuit: r.compradorCuit ?? '',
      compradorContacto: r.compradorContacto ?? '',
      compradorTelefono: r.compradorTelefono ?? r.telefono ?? '',
      compradorEmail: r.compradorEmail ?? r.email ?? '',
      compradorDomicilio: r.compradorDomicilio ?? r.domicilio ?? '',
      vendedorTipo: r.vendedorTipo ?? 'empresa',
      vendedorRazonSocial: r.vendedorRazonSocial ?? 'IT Solutions Software',
      vendedorTelefono: r.vendedorTelefono ?? r.telefono ?? this.telefonoContacto,
      politica: r.politica ?? this.config.get().politica
    };
    if (r.clienteId) {
      this.vinculoClienteComprador = this.clientesDisponibles.find(c => c.id === r.clienteId) ?? null;
    }
    this.sincronizarCatalogo();
    this.imprimiendo = null;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async guardar(imprimir: boolean = false, compartir: boolean = false): Promise<RemitoCompraventa | null> {
    const f = this.formulario;
    const compradorTipo = f.compradorTipo === 'empresa' ? 'empresa' : 'persona';
    const nombreComprador = compradorTipo === 'empresa'
      ? String(f.compradorRazonSocial ?? '').trim()
      : `${String(f.compradorNombre ?? '').trim()} ${String(f.compradorApellido ?? '').trim()}`.trim();
    if (!nombreComprador) {
      this.error(compradorTipo === 'empresa'
        ? 'Ingresá la razón social del comprador.'
        : 'Ingresá el nombre del comprador.');
      return null;
    }
    const nombreVendedor = f.vendedorTipo === 'persona'
      ? `${String(f.vendedorNombre ?? '').trim()} ${String(f.vendedorApellido ?? '').trim()}`.trim()
      : String(f.vendedorRazonSocial ?? '').trim();
    if (!nombreVendedor) {
      this.error(f.vendedorTipo === 'persona'
        ? 'Ingresá el nombre del vendedor.'
        : 'Ingresá la razón social del vendedor.');
      return null;
    }
    const monto = Number(f.monto);
    if (f.monto != null && f.monto !== '' && (!Number.isFinite(monto) || monto < 0)) {
      this.error('Ingresá un importe válido.');
      return null;
    }
    const tipoEquipo = String(f.tipoEquipo ?? '').trim();
    const marcaEquipo = String(f.marca ?? '').trim();
    const modeloEquipo = String(f.modelo ?? '').trim();
    if (tipoEquipo && marcaEquipo) {
      await this.catalogo.agregarMarca(tipoEquipo, marcaEquipo);
      if (modeloEquipo) await this.catalogo.agregarModelo(tipoEquipo, marcaEquipo, modeloEquipo);
    }
    const datos: Omit<RemitoCompraventa, 'id' | 'nro'> = {
      fecha: f.fecha || hoyISO(),
      operacion: f.operacion === 'compra' ? 'compra' : 'venta',
      clienteId: this.vinculoClienteComprador?.id
        ?? this.vinculoClienteVendedor?.id
        ?? (this.vinculoOrdenComprador?.clienteId ?? this.vinculoOrdenVendedor?.clienteId ?? undefined),
      ordenId: this.vinculoOrdenComprador?.id ?? this.vinculoOrdenVendedor?.id,
      nombre: nombreComprador,
      apellido: String(f.compradorApellido ?? '').trim(),
      dni: String(f.compradorDni ?? '').trim(),
      telefono: String(f.compradorTelefono ?? '').trim(),
      domicilio: String(f.compradorDomicilio ?? '').trim(),
      email: String(f.compradorEmail ?? '').trim(),
      compradorTipo,
      compradorNombre: String(f.compradorNombre ?? '').trim(),
      compradorApellido: String(f.compradorApellido ?? '').trim(),
      compradorRazonSocial: String(f.compradorRazonSocial ?? '').trim(),
      compradorCuit: String(f.compradorCuit ?? '').trim(),
      compradorContacto: String(f.compradorContacto ?? '').trim(),
      compradorDni: String(f.compradorDni ?? '').trim(),
      compradorTelefono: String(f.compradorTelefono ?? '').trim(),
      compradorEmail: String(f.compradorEmail ?? '').trim(),
      compradorDomicilio: String(f.compradorDomicilio ?? '').trim(),
      vendedorTipo: f.vendedorTipo === 'persona' ? 'persona' : 'empresa',
      vendedorNombre: String(f.vendedorNombre ?? '').trim(),
      vendedorApellido: String(f.vendedorApellido ?? '').trim(),
      vendedorRazonSocial: String(f.vendedorRazonSocial ?? '').trim(),
      vendedorCuit: String(f.vendedorCuit ?? '').trim(),
      vendedorContacto: String(f.vendedorContacto ?? '').trim(),
      vendedorDni: String(f.vendedorDni ?? '').trim(),
      vendedorTelefono: String(f.vendedorTelefono ?? '').trim(),
      vendedorEmail: String(f.vendedorEmail ?? '').trim(),
      vendedorDomicilio: String(f.vendedorDomicilio ?? '').trim(),
      tipoEquipo: String(f.tipoEquipo ?? '').trim(),
      marca: String(f.marca ?? '').trim(),
      modelo: String(f.modelo ?? '').trim(),
      serieImei: String(f.serieImei ?? '').trim(),
      detalle: String(f.detalle ?? '').trim(),
      monto: f.monto == null || f.monto === '' ? null : monto,
      politica: String(f.politica ?? '').trim() || this.config.get().politica,
      emitidoPorNombre: f.emitidoPorNombre || this.authService.getCurrentUser()
    };
    try {
      const eraEdicion = !!this.editando;
      let guardado: RemitoCompraventa;
      if (this.editando) {
        guardado = await this.service.update(this.editando, datos);
      } else {
        guardado = await this.service.save(datos);
      }
      this.cargar();
      this.nuevo();
      // Va después de nuevo(), que limpia el mensaje.
      this.mensaje = eraEdicion ? 'Remito actualizado.' : `Remito #${guardado.nro} guardado.`;
      if (imprimir) {
        this.imprimiendo = guardado;
        setTimeout(() => this.imprimir(), 120);
      }
      if (compartir) this.compartirWhatsApp(guardado);
      return guardado;
    } catch {
      this.error('No se pudo guardar el remito.');
      return null;
    }
  }

  async guardarNota(imprimir: boolean = false, compartir: boolean = false): Promise<NotaCredito | null> {
    const f = this.notaFormulario;
    const para = String(f.para ?? '').trim();
    const concepto = String(f.concepto ?? '').trim();
    if (!para) { this.error('Ingresá el destinatario de la nota de crédito.'); return null; }
    if (!concepto) { this.error('Ingresá el concepto de la nota de crédito.'); return null; }
    const valor = Number(f.valor);
    if (f.valor === '' || f.valor == null || !Number.isFinite(valor) || valor < 0) {
      this.error('Ingresá un valor válido.');
      return null;
    }
    if (compartir && !String(f.telefono ?? '').trim()) {
      this.error('Ingresá el teléfono para compartir por WhatsApp.');
      return null;
    }
    const datos: Omit<NotaCredito, 'id' | 'nro'> = {
      fecha: f.fecha || this.notasService.hoy(),
      clienteId: this.vinculoClienteNota?.id ?? (this.vinculoOrdenNota?.clienteId ?? undefined),
      nombre: para,
      telefono: String(f.telefono ?? '').trim(),
      detalle: concepto,
      monto: valor,
      validezHasta: f.validezHasta || undefined,
      emitidoPorNombre: 'IT Solutions Software'
    };
    try {
      const guardada = this.notaEditando
        ? await this.notasService.update(this.notaEditando, datos)
        : await this.notasService.save(datos);
      this.mensaje = this.notaEditando
        ? 'Nota de crédito actualizada.'
        : `Nota de crédito #${guardada.nro} guardada.`;
      this.mensajeError = false;
      this.cargarNotas();
      if (imprimir) this.router.navigate(['/notas-credito', guardada.id, 'imprimir']);
      if (compartir) {
        const texto = `Hola ${para}, te compartimos la nota de crédito #${guardada.nro} por $ ${formatearImporte(valor)}. Detalle: ${concepto}.`;
        window.open(linkWhatsApp(String(f.telefono), texto), '_blank', 'noopener');
      }
      this.nuevaNota();
      return guardada;
    } catch {
      this.error('No se pudo guardar la nota de crédito.');
      return null;
    }
  }

  editarNota(nota: NotaCredito): void {
    this.documento = 'notaCredito';
    this.desvincularSinMensaje();
    this.notaEditando = nota.id;
    this.notaFormulario = {
      fecha: nota.fecha || this.notasService.hoy(),
      para: nota.nombre,
      telefono: nota.telefono || '',
      concepto: nota.detalle,
      valor: nota.monto ?? null,
      validezHasta: nota.validezHasta || '',
      emitidoPor: nota.emitidoPorNombre || 'IT Solutions Software'
    };
    if (nota.clienteId) {
      this.vinculoClienteNota = this.clientesDisponibles.find(c => c.id === nota.clienteId) ?? null;
    }
    this.mensaje = '';
    this.mensajeError = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async eliminarNota(nota: NotaCredito): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar esta nota de crédito?', `Nota #${nota.nro} · ${nota.nombre}`)) return;
    await this.notasService.delete(nota.id);
    this.cargarNotas();
    if (this.notaEditando === nota.id) this.nuevaNota();
    this.mensaje = `Nota de crédito #${nota.nro} eliminada.`;
    this.mensajeError = false;
  }

  onOperacionChange(): void {
    if (this.formulario.operacion === 'compra') {
      this.formulario.compradorTipo = 'empresa';
      this.formulario.compradorRazonSocial = '';
      this.formulario.vendedorTipo = 'persona';
    } else {
      this.formulario.compradorTipo = 'persona';
      this.formulario.vendedorTipo = 'empresa';
      this.formulario.vendedorRazonSocial = '';
    }
  }

  private filtrar(lista: string[], busqueda: string): string[] {
    const q = busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(v => v.toLowerCase().includes(q));
  }

  get tiposEquipoFiltrados(): string[] { return this.filtrar(this.tiposEquipo, this.tipoBusqueda); }
  get marcasFiltradas(): string[] { return this.filtrar(this.marcas, this.marcaBusqueda); }
  get modelosFiltrados(): string[] { return this.filtrar(this.modelos, this.modeloBusqueda); }

  get tipoNuevo(): string | null {
    const valor = this.tipoBusqueda.trim();
    return valor && !this.tiposEquipo.some(v => v.toLowerCase() === valor.toLowerCase()) ? valor : null;
  }

  get marcaNueva(): string | null {
    const valor = this.marcaBusqueda.trim();
    return valor && !this.marcas.some(v => v.toLowerCase() === valor.toLowerCase()) ? valor : null;
  }

  get modeloNuevo(): string | null {
    const valor = this.modeloBusqueda.trim();
    return valor && !this.modelos.some(v => v.toLowerCase() === valor.toLowerCase()) ? valor : null;
  }

  seleccionarTipo(valor: string): void {
    this.formulario.tipoEquipo = valor;
    const normalizada = this.catalogo.normalizarSeleccion(
      valor,
      this.formulario.marca,
      this.formulario.modelo
    );
    this.formulario.marca = normalizada.marca;
    this.formulario.modelo = normalizada.modelo;
    this.sincronizarCatalogo();
    this.tipoBusqueda = '';
    this.tipoDropdownOpen = false;
  }

  seleccionarMarca(valor: string): void {
    const normalizada = this.catalogo.normalizarSeleccion(
      String(this.formulario?.tipoEquipo ?? ''),
      valor,
      this.formulario?.modelo
    );
    this.formulario.marca = valor;
    this.formulario.modelo = normalizada.modelo;
    this.sincronizarCatalogo();
    this.marcaBusqueda = '';
    this.marcaDropdownOpen = false;
  }

  seleccionarModelo(valor: string): void {
    this.formulario.modelo = valor;
    this.modeloBusqueda = '';
    this.modeloDropdownOpen = false;
  }

  async cargarNuevoTipo(): Promise<void> {
    const valor = this.tipoNuevo;
    if (!valor) return;
    this.tiposEquipo = await this.tiposEquipoService.agregar(valor);
    this.seleccionarTipo(valor);
  }

  async cargarNuevaMarca(): Promise<void> {
    const valor = this.marcaNueva;
    if (!valor) return;
    await this.catalogo.agregarMarca(String(this.formulario?.tipoEquipo ?? ''), valor);
    this.seleccionarMarca(valor);
  }

  async cargarNuevoModelo(): Promise<void> {
    const valor = this.modeloNuevo;
    if (!valor) return;
    await this.catalogo.agregarModelo(
      String(this.formulario?.tipoEquipo ?? ''),
      String(this.formulario?.marca ?? ''),
      valor
    );
    this.seleccionarModelo(valor);
    this.sincronizarCatalogo();
  }

  operacionLabel(r: RemitoCompraventa): string {
    return r.operacion === 'compra' ? 'Compra' : 'Venta';
  }

  nombreComprador(r: RemitoCompraventa): string {
    return (r.compradorTipo === 'empresa' ? r.compradorRazonSocial : null)
      || r.nombre
      || `${r.compradorNombre ?? ''} ${r.compradorApellido ?? ''}`.trim()
      || '—';
  }

  identificacionComprador(r: RemitoCompraventa): string {
    return r.compradorTipo === 'empresa'
      ? (r.compradorCuit || '—')
      : (r.compradorDni || r.dni || '—');
  }

  telefonoComprador(r: RemitoCompraventa): string {
    return r.compradorTelefono || r.telefono || '—';
  }

  nombreVendedor(r: RemitoCompraventa): string {
    return (r.vendedorTipo === 'persona'
      ? `${r.vendedorNombre ?? ''} ${r.vendedorApellido ?? ''}`.trim()
      : r.vendedorRazonSocial)
      || this.empresa
      || '—';
  }

  identificacionVendedor(r: RemitoCompraventa): string {
    return r.vendedorTipo === 'persona'
      ? (r.vendedorDni || '—')
      : (r.vendedorCuit || '—');
  }

  ver(r: RemitoCompraventa): void {
    this.imprimiendo = r;
    this.editando = null;
  }

  /** Ver e imprimir un remito del historial. */
  imprimirRemito(r: RemitoCompraventa): void {
    this.ver(r);
    setTimeout(() => this.imprimir(), 100);
  }

  cerrar(): void {
    this.imprimiendo = null;
  }

  async eliminar(r: RemitoCompraventa): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar este remito?', `Remito #${r.nro} · ${r.nombre}`)) return;
    await this.service.delete(r.id);
    this.mensaje = `Remito #${r.nro} eliminado.`;
    this.mensajeError = false;
    this.cargar();
    if (this.imprimiendo?.id === r.id) this.imprimiendo = null;
  }

  compartirWhatsApp(r: RemitoCompraventa): void {
    const mensaje =
      `Hola ${this.nombreComprador(r)}, te compartimos el remito de compra-venta #${r.nro} ` +
      `por ${r.monto != null ? `$ ${formatearImporte(r.monto)}` : 'equipo'}. ` +
      `Podés verlo en: ${window.location.origin}/gestion-comercial/remito-compraventa`;
    window.open(linkWhatsApp(this.telefonoComprador(r), mensaje), '_blank', 'noopener');
  }

  get logoUrl(): string | null { return this.logoService.getDataUrl(); }

  get firmaEmisor(): FirmaDigital | null {
    return this.firmaService.firmar(this.authService.getCurrentUser(), 'Remito de compra-venta', this.imprimiendo?.emitidoPorNombre || undefined);
  }

  get firmaFecha(): string { return this.firmaService.fechaBonita(this.firmaEmisor?.fecha); }

  formatearImporteEntero(valor: number | null | undefined): string { return formatearImporteEntero(valor); }

  formatearImporte(valor: number | null | undefined): string { return formatearImporteEntero(valor); }

  /** Importe en pesos redondo, como en Clientes (solo enteros con punto de miles). */
  formatearPesos(valor: number | null | undefined): string {
    const entero = Math.trunc(Number(valor ?? 0));
    return Number.isFinite(entero) && entero !== 0
      ? '$ ' + formatearImporteEntero(entero)
      : '—';
  }

  /** Formatea el importe mientras se escribe (agrupa miles, sin decimales). */
  onImporteRemitoInput(event: Event, campo: 'monto' | 'valor'): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitos = (input.value.slice(0, cursor).match(/\d/g) ?? []).length;
    const alFinal = cursor === input.value.length;
    const texto = formatearImporteEnCursoEntero(input.value);
    const numero = normalizarImporteEntero(texto);
    if (campo === 'monto') this.formulario.monto = numero;
    else this.notaFormulario.valor = numero;
    input.value = texto;
    let vistos = 0;
    let pos = texto.length;
    for (let i = 0; i < texto.length; i++) {
      if (/\d/.test(texto[i])) vistos++;
      if (vistos === digitos) { pos = i + 1; break; }
    }
    if (alFinal) pos = texto.length;
    if (typeof input.setSelectionRange === 'function') input.setSelectionRange(pos, pos);
  }

  fechaTexto(fecha?: string): string { return formatearFechaDocumento(fecha); }

  imprimir(): void { window.print(); }

  async descargarPDF(): Promise<void> {
    if (!this.imprimiendo || this.generandoPdf) return;
    this.generandoPdf = true;
    try {
      const el = document.querySelector('.rc-a4') as HTMLElement;
      if (!el) return;
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const img = canvasBlancoYNegro(canvas).toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const w = pdf.internal.pageSize.getWidth();
      const h = pdf.internal.pageSize.getHeight();
      const imgH = (canvas.height * w) / canvas.width;
      let restante = imgH;
      let pos = 0;
      pdf.addImage(img, 'PNG', 0, pos, w, imgH);
      restante -= h;
      while (restante > 0) {
        pos = restante - imgH;
        pdf.addPage();
        pdf.addImage(img, 'PNG', 0, pos, w, imgH);
        restante -= h;
      }
      pdf.save(`RemitoCompraventa-${this.imprimiendo.nro}-${String(this.imprimiendo.nombre).replace(/\s+/g, '_')}.pdf`);
    } finally {
      this.generandoPdf = false;
    }
  }

  private error(texto: string): void {
    this.mensaje = texto;
    this.mensajeError = true;
  }
}
