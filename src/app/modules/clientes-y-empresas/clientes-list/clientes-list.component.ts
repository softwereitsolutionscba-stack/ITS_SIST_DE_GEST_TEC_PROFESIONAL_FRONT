import { AvisosService } from '../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../core/ui/confirmacion.service';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Cliente, HistorialEquipo } from '../cliente.model';
import { ClientesYEmpresasService } from '../clientes.service';
import { alHaberNovedades } from '../../../core/services/novedades.service';
import { linkWhatsApp, normalizarTelefonoWhatsApp } from '../../../core/utils/whatsapp.utils';
import { exportarExcel } from '../../../core/utils/excel.utils';
import { fechaISO } from '../../../core/utils/fechas.utils';
import { porId, Tabla } from '../../../core/ui/tabla';
import { mensajeDeError } from '../../../core/datos/api.service';

type Filtro = 'todos' | 'activos' | 'inactivos';
type TipoFiltro = 'todos' | 'clientes' | 'empresas';

@Component({
  standalone: false,
  selector: 'app-clientes-list',
  templateUrl: './clientes-list.component.html',
  styleUrls: ['./clientes-list.component.scss']
})
export class ClientesListComponent implements OnInit {
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);

  clientes: Cliente[] = [];
  busqueda = '';
  filtroActivo: Filtro = 'todos';
  tipoFiltro: TipoFiltro = 'todos';
  verHistorial: boolean = false;
  detalleVisible = false;
  clienteSeleccionado: Cliente | null = null;

  dialogVisible = false;
  editingCliente: Cliente | undefined;

  readonly porId = porId;
  readonly tabla = new Tabla<Cliente>({
    nombre: c => c.nombre, telefono: c => c.telefono, email: c => c.email, tipo: c => c.tipo,
    estado: c => c.activo ? 'Activo' : 'Inactivo', alta: c => fechaISO(c.fechaCreacion)
  }, 'nombre');

  /** Las filas de la página actual. */
  get filas(): Cliente[] {
    return this.tabla.ver(this.clientesFiltrados, this.busqueda, this.filtroActivo, this.tipoFiltro);
  }

  /** Descarga lo que se está viendo: respeta los filtros y el orden, con todas las páginas. */
  exportar(): void {
    exportarExcel('Clientes', [
      { titulo: 'Nombre / Razón social', valor: c => c.nombre },
      { titulo: 'Tipo', valor: c => c.tipo === 'empresa' ? 'Empresa' : 'Cliente' },
      { titulo: 'DNI', valor: c => c.dni },
      { titulo: 'CUIT', valor: c => c.cuit },
      { titulo: 'Contacto', valor: c => c.contacto },
      { titulo: 'Teléfono', valor: c => c.telefono },
      { titulo: 'Email', valor: c => c.email },
      { titulo: 'Domicilio', valor: c => c.domicilio },
      { titulo: 'Estado', valor: c => c.activo ? 'Activo' : 'Inactivo' },
      { titulo: 'Alta', valor: c => c.fechaCreacion, tipo: 'fecha' }
    ], this.tabla.ordenada(this.clientesFiltrados));
  }

  get clientesFiltrados(): Cliente[] {
    let lista = this.clientes;

    // Filtrar por tipo (cliente/empresa)
    if (this.tipoFiltro === 'clientes') {
      lista = lista.filter(c => c.tipo === 'cliente');
    } else if (this.tipoFiltro === 'empresas') {
      lista = lista.filter(c => c.tipo === 'empresa');
    }

    // Filtrar por activo/inactivo/todos
    if (this.filtroActivo === 'activos')   lista = lista.filter(c => c.activo);
    if (this.filtroActivo === 'inactivos') lista = lista.filter(c => !c.activo);

    // Filtrar por búsqueda
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(c =>
      c.nombre.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.telefono.includes(q) ||
      (c.dni ?? '').toLowerCase().includes(q)
    );
  }

  constructor(private service: ClientesYEmpresasService, private route: ActivatedRoute, private router: Router) {
    alHaberNovedades(() => this.loadClientes());
    // El buscador de la barra superior abre un cliente con ?ver=ID.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(parametros => {
      const id = Number(parametros.get('ver'));
      const cliente = id ? this.service.getAll().find(c => c.id === id) : undefined;
      if (cliente) this.verCliente(cliente);
      // Se quita de la dirección para poder volver a buscar el mismo cliente.
      if (id) this.router.navigate([], { queryParams: {}, replaceUrl: true });
    });
  }

  ngOnInit(): void {
    this.loadClientes();
  }

  private loadClientes(): void {
    this.clientes = this.service.getAll();
  }

  setFiltro(f: Filtro): void {
    this.filtroActivo = f;
    this.tipoFiltro = 'todos'; // reset tipo al cambiar filtro activo
  }

  setTipoFiltro(t: TipoFiltro): void {
    this.tipoFiltro = t;
  }

  openNew(): void {
    this.editingCliente = undefined;
    this.dialogVisible = true;
    this.verHistorial = false;
    this.clienteSeleccionado = null;
  }

  editCliente(cliente: Cliente): void {
    this.editingCliente = cliente;
    this.dialogVisible = true;
    this.verHistorial = false;
    this.clienteSeleccionado = cliente;
  }

  onClienteGuardado(cliente: Cliente): void {
    this.loadClientes();
    this.dialogVisible = false;
    this.showToast('success', this.editingCliente ? 'Cliente actualizado.' : 'Cliente creado.');
  }

  /** Quiso cargar uno que ya estaba: se abre el que existe. */
  onClienteExistente(cliente: Cliente): void {
    this.dialogVisible = false;
    this.verCliente(cliente);
    this.showToast('success', 'Este cliente ya estaba cargado.');
  }

  async confirmDelete(cliente: Cliente): Promise<void> {
    if (!await this.confirmacion.eliminar(`¿Eliminar ${cliente.tipo === 'cliente' ? 'este cliente' : 'esta empresa'}?`, cliente.nombre)) return;
    try {
      await this.service.delete(cliente.id);
      this.loadClientes();
      this.showToast('success', 'Eliminado.');
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo eliminar.'));
    }
  }

  closeDialog(): void {
    this.dialogVisible = false;
    this.verHistorial = false;
    this.clienteSeleccionado = null;
  }

  iniciales(nombre: string): string {
    return nombre.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  compartirWhatsApp(cliente: Cliente): void {
    if (!normalizarTelefonoWhatsApp(cliente.telefono)) {
      this.showToast('error', 'El cliente/empresa no tiene un teléfono válido cargado.');
      return;
    }
    const mensaje = `Hola ${cliente.nombre}, te escribimos desde it Solutions.`;
    window.open(linkWhatsApp(cliente.telefono, mensaje), '_blank');
  }

  verCliente(cliente: Cliente): void {
    this.clienteSeleccionado = cliente;
    this.detalleVisible = true;
    this.verHistorial = false;
  }

  cerrarDetalle(): void {
    this.detalleVisible = false;
    this.clienteSeleccionado = null;
  }

  async toggleBloqueo(cliente: Cliente): Promise<void> {
    try {
      await this.service.update(cliente.id, { activo: !cliente.activo });
      cliente.activo = !cliente.activo;
      this.loadClientes();
      this.showToast('success', cliente.activo ? 'Cliente activado.' : 'Cliente bloqueado.');
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo cambiar el estado del cliente.'));
    }
  }

  verHistorialCliente(cliente: Cliente): void {
    this.clienteSeleccionado = cliente;
    this.verHistorial = true;
    this.detalleVisible = false;
  }

  cerrarHistorial(): void {
    this.verHistorial = false;
    this.clienteSeleccionado = null;
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.avisos.mostrar(type, message);
  }
}