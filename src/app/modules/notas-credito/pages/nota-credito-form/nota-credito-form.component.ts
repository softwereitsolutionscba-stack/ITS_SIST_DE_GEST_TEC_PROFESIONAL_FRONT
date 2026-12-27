import { AvisosService } from '../../../../core/ui/avisos.service';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../../../core/services/auth.service';
import {
  formatearImporte,
  formatearImporteEntero,
  formatearImporteEnCursoEntero,
  normalizarImporteEntero
} from '../../../../core/utils/importes.utils';
import { NotaCredito } from '../../nota-credito.model';
import { NotasCreditoService } from '../../notas-credito.service';
import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';
import { Cliente } from '../../../clientes-y-empresas/cliente.model';
import { ConfiguracionCompraventaService, DatosEmpresaCompraventa } from '../../../../core/services/configuracion-compraventa.service';
import { SelectModernoOption } from '../../../../shared/components/select-moderno/select-moderno.component';
import { WorkOrder, WorkOrderService } from '../../../work-order/work-order.service';
import { dividirNombreCompleto } from '../../../../core/utils/nombres.utils';

@Component({
  standalone: false,
  selector: 'app-nota-credito-form',
  templateUrl: './nota-credito-form.component.html',
  styleUrls: ['./nota-credito-form.component.scss']
})
export class NotaCreditoFormComponent implements OnInit {
  private readonly avisos = inject(AvisosService);

  form: FormGroup;
  modoEdicion = false;
  id: number | null = null;
  mensaje = '';
  mensajeError = false;

  // ── Vinculación con cliente registrado u orden de trabajo ──
  vinculoModo: 'cliente' | 'orden' | null = null;
  vinculoBusqueda = '';
  clientesDisponibles: Cliente[] = [];
  ordenesDisponibles: WorkOrder[] = [];
  vinculoCliente: Cliente | null = null;
  vinculoOrden: WorkOrder | null = null;

  // ── Clientes/empresas registradas e IT Solutions - Softwere ──
  entidadesRegistradas: Cliente[] = [];
  empresaId: number | 'it' | '' = '';
  creandoEntidad = false;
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
      { value: 'it', label: 'IT Solutions - Softwere', icon: 'business' },
      ...clientes
    ];
  }

  constructor(
    private fb: FormBuilder,
    private service: NotasCreditoService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private clientesService: ClientesYEmpresasService,
    private ordenesService: WorkOrderService,
    private configCompraventa: ConfiguracionCompraventaService
  ) {
    this.form = this.fb.group({
      fecha: ['', Validators.required],
      nombre: ['', Validators.required],
      apellido: [''],
      dni: [''],
      telefono: [''],
      email: [''],
      domicilio: [''],
      montoTexto: [''],
      detalle: ['', Validators.required],
      emitidoPor: ['']
    });
  }

  get f() { return this.form.controls; }

  ngOnInit(): void {
    this.clientesDisponibles = this.clientesService.getAll().filter(c => c.activo !== false);
    this.entidadesRegistradas = this.clientesDisponibles;
    this.ordenesDisponibles = this.ordenesService.getAll()
      .filter(o => !!o.nombre?.trim())
      .sort((a, b) => b.nro - a.nro);

    this.form.patchValue({
      fecha: this.service.hoy(),
      emitidoPor: this.authService.getCurrentUser()
    });

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) return;

    const nota = this.service.getById(id);
    if (!nota) { this.router.navigate(['/notas-credito']); return; }

    this.id = nota.id;
    this.modoEdicion = true;
    this.form.patchValue({
      fecha: nota.fecha || this.service.hoy(),
      nombre: nota.nombre,
      apellido: nota.apellido ?? '',
      dni: nota.dni ?? '',
      telefono: nota.telefono ?? '',
      email: nota.email ?? '',
      domicilio: nota.domicilio ?? '',
      montoTexto: nota.monto != null ? formatearImporte(nota.monto) : '',
      detalle: nota.detalle,
      emitidoPor: nota.emitidoPorNombre ?? this.authService.getCurrentUser()
    });
    if (nota.clienteId) {
      this.vinculoCliente = this.clientesDisponibles.find(c => c.id === nota.clienteId) ?? null;
    }
  }

  crearEntidad(tipo: 'cliente' | 'empresa'): void {
    this.tipoNuevaEntidad = tipo;
    this.creandoEntidad = true;
  }

  onEntidadCreada(cliente: Cliente): void {
    this.creandoEntidad = false;
    this.entidadesRegistradas = this.clientesDisponibles = this.clientesService.getAll().filter(c => c.activo !== false);
    this.empresaId = cliente.id;
    this.form.patchValue({
      nombre: cliente.razonSocial || cliente.nombre,
      apellido: '',
      dni: cliente.tipo === 'empresa' ? (cliente.cuit || '') : String((cliente as any).dni ?? ''),
      telefono: cliente.telefono || '',
      email: cliente.email || '',
      domicilio: cliente.domicilio || ''
    });
    this.mensaje = `${cliente.razonSocial || cliente.nombre} agregado y vinculado.`;
    this.mensajeError = false;
  }

  /** Carga automáticamente los datos de IT Solutions o de una empresa registrada. */
  onEmpresaChange(): void {
    let datos: DatosEmpresaCompraventa | null = null;
    if (this.empresaId === 'it') {
      datos = this.configCompraventa.get().empresa;
    } else if (typeof this.empresaId === 'number') {
      const c = this.entidadesRegistradas.find(e => e.id === this.empresaId);
      if (c) {
        datos = {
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
    if (!datos) return;
    const separado = dividirNombreCompleto(datos.razonSocial);
    this.form.patchValue({
      nombre: separado.nombre,
      apellido: separado.apellido,
      dni: datos.cuit,
      telefono: datos.telefono,
      email: datos.email,
      domicilio: datos.domicilio
    });
    this.mensaje = `Datos de ${datos.razonSocial} cargados automáticamente.`;
    this.mensajeError = false;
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

  abrirVinculo(modo: 'cliente' | 'orden'): void {
    this.vinculoModo = this.vinculoModo === modo ? null : modo;
    this.vinculoBusqueda = '';
  }

  cerrarVinculo(): void {
    this.vinculoModo = null;
    this.vinculoBusqueda = '';
  }

  get vinculoActivo(): boolean {
    return !!this.vinculoCliente || !!this.vinculoOrden;
  }

  get vinculoEtiqueta(): string {
    if (this.vinculoCliente) {
      const c = this.vinculoCliente;
      const nombre = c.tipo === 'empresa' ? (c.razonSocial || c.nombre) : c.nombre;
      return `${nombre} · ${c.tipo === 'empresa' ? 'Empresa' : 'Cliente'} #${c.id}`;
    }
    if (this.vinculoOrden) {
      const o = this.vinculoOrden;
      return `${o.nombre} · Orden #${o.nro}`;
    }
    return '';
  }

  private aplicarDatosVinculados(datos: {
    nombre: string; apellido: string; dni: string; telefono: string;
    email: string; domicilio: string;
  }): void {
    this.form.patchValue({
      nombre: datos.nombre,
      apellido: datos.apellido,
      dni: datos.dni,
      telefono: datos.telefono,
      email: datos.email,
      domicilio: datos.domicilio
    });
    this.mensaje = 'Datos del cliente cargados automáticamente.';
    this.mensajeError = false;
  }

  seleccionarClienteVinculado(c: Cliente): void {
    this.vinculoCliente = c;
    this.vinculoOrden = null;
    const separado = dividirNombreCompleto(c.nombre);
    const esEmpresa = c.tipo === 'empresa';
    this.aplicarDatosVinculados({
      nombre: esEmpresa ? (c.razonSocial || c.nombre) : separado.nombre,
      apellido: esEmpresa ? '' : separado.apellido,
      dni: esEmpresa ? (c.cuit || '') : String((c as any).dni ?? ''),
      telefono: c.telefono || '',
      email: c.email || '',
      domicilio: c.domicilio || ''
    });
    this.cerrarVinculo();
  }

  seleccionarOrdenVinculada(o: WorkOrder): void {
    this.vinculoOrden = o;
    this.vinculoCliente = null;
    const cliente = o.clienteId ? this.clientesDisponibles.find(c => c.id === o.clienteId) : undefined;
    const separado = dividirNombreCompleto(o.nombre);
    const esEmpresa = cliente?.tipo === 'empresa';
    this.aplicarDatosVinculados({
      nombre: esEmpresa ? (cliente!.razonSocial || cliente!.nombre) : separado.nombre,
      apellido: esEmpresa ? '' : (o.apellido || separado.apellido),
      dni: esEmpresa ? (cliente!.cuit || '') : String(o.dni ?? (cliente as any)?.dni ?? ''),
      telefono: o.telefono || cliente?.telefono || '',
      email: cliente?.email || '',
      domicilio: o.domicilio || cliente?.domicilio || ''
    });
    this.cerrarVinculo();
  }

  desvincularCliente(): void {
    this.vinculoCliente = null;
    this.vinculoOrden = null;
    this.cerrarVinculo();
    this.mensaje = 'Vinculación quitada. Podés editar los datos manualmente.';
    this.mensajeError = false;
  }

  formatearMonto(): void {
    const control = this.form.get('montoTexto');
    const valor = formatearImporteEnCursoEntero(String(control?.value ?? ''));
    control?.setValue(valor, { emitEvent: false });
  }

  async guardar(): Promise<void> {
    this.mensaje = '';
    this.mensajeError = false;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.mensaje = 'Completá el nombre del cliente y el detalle de la nota de crédito.';
      this.mensajeError = true;
      return;
    }

    const fv = this.form.getRawValue();
    const monto = normalizarImporteEntero(String(fv.montoTexto ?? ''));
    const datos = {
      fecha: fv.fecha || this.service.hoy(),
      clienteId: this.vinculoCliente?.id ?? (this.vinculoOrden?.clienteId ?? undefined),
      nombre: String(fv.nombre ?? '').trim(),
      apellido: String(fv.apellido ?? '').trim(),
      dni: String(fv.dni ?? '').trim(),
      telefono: String(fv.telefono ?? '').trim(),
      email: String(fv.email ?? '').trim(),
      domicilio: String(fv.domicilio ?? '').trim(),
      monto,
      detalle: String(fv.detalle ?? '').trim(),
      emitidoPorNombre: String(fv.emitidoPor ?? '').trim() || this.authService.getCurrentUser()
    };

    if (this.modoEdicion && this.id) {
      await this.service.update(this.id, datos);
    } else {
      await this.service.save(datos);
    }
    this.avisos.mostrar('success', this.modoEdicion ? 'Nota de crédito actualizada.' : 'Nota de crédito guardada.');

    this.router.navigate(['/notas-credito']);
  }

  cancelar(): void {
    this.router.navigate(['/notas-credito']);
  }

  get titulo(): string {
    return this.modoEdicion ? 'Editar nota de crédito' : 'Nueva nota de crédito';
  }
}
