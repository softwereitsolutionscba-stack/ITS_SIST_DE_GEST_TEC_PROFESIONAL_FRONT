import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Cliente, HistorialEquipo } from '../cliente.model';
import { ClientesYEmpresasService } from '../clientes.service';
import { linkWhatsApp, normalizarTelefonoWhatsApp } from '../../../core/utils/whatsapp.utils';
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
  clientes: Cliente[] = [];
  busqueda = '';
  filtroActivo: Filtro = 'todos';
  tipoFiltro: TipoFiltro = 'todos';
  verHistorial: boolean = false;
  detalleVisible = false;
  clienteSeleccionado: Cliente | null = null;

  dialogVisible = false;
  editingCliente: Cliente | undefined;
  toast: { type: 'success' | 'error'; message: string } | null = null;
  private toastTimer: any;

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
      c.telefono.includes(q)
    );
  }

  constructor(private service: ClientesYEmpresasService, private cdr: ChangeDetectorRef) {}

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

  async confirmDelete(cliente: Cliente): Promise<void> {
    if (!confirm(`¿Eliminar a ${cliente.tipo === 'cliente' ? 'cliente' : 'empresa'} "${cliente.nombre}"?`)) return;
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
    clearTimeout(this.toastTimer);
    this.toast = { type, message };
    this.toastTimer = setTimeout(() => {
      this.toast = null;
      this.cdr.detectChanges();
    }, 2000);
  }
}