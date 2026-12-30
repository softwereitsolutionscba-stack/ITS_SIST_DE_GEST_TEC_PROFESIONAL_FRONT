import { alHaberNovedades } from '../../../core/services/novedades.service';
import { AvisosService } from '../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../core/ui/confirmacion.service';
import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Usuario, UserRole } from '../usuario.model';
import { PermisoKey, PERMISOS, permisosPorRol } from '../permisos.model';
import { LARGO_MINIMO_PASSWORD, UsuariosService, UsuarioRequest } from '../usuarios.service';
import { TecnicosService } from '../../tecnicos/tecnicos.service';
import { Tecnico } from '../../tecnicos/tecnico.model';
import { porId, Tabla } from '../../../core/ui/tabla';
import { mensajeDeError } from '../../../core/datos/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { dividirNombreCompleto, unirNombreApellido } from '../../../core/utils/nombres.utils';

@Component({
  standalone: false,
  selector: 'app-usuarios-list',
  templateUrl: './usuarios-list.component.html',
  styleUrls: ['./usuarios-list.component.scss']
})
export class UsuariosListComponent implements OnInit {
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);

  usuarios: Usuario[] = [];
  tecnicos: Tecnico[] = [];
  dialogVisible = false;
  detalleVisible = false;
  usuarioDetalle: Usuario | null = null;
  editingId: number | null = null;
  usuarioForm!: FormGroup;
  busqueda = '';
  currentUserId = 0;

  esAdmin = false;
  readonly roles: { label: string; value: UserRole; descripcion: string }[] = [
    { label: 'Administrador',   value: 'Administrador',   descripcion: 'Acceso completo a todos los módulos y a la configuración.' },
    { label: 'Recepcionista',   value: 'Recepcionista',   descripcion: 'Órdenes, presupuestos, clientes y tercerizados.' },
    { label: 'Técnico Interno', value: 'Técnico Interno', descripcion: 'Órdenes y presupuestos del taller.' },
    { label: 'Técnico Externo', value: 'Técnico Externo', descripcion: 'Solo las órdenes vinculadas a su técnico.' },
  ];

  readonly permisos = PERMISOS;
  permisosSeleccionados = new Set<PermisoKey>();
  permisosExpandidos = true;

  get rolSeleccionado(): UserRole {
    return this.f['rol']?.value;
  }

  // ── Desplegable de roles (mismo estilo que "Tipo de equipo") ──
  rolesDropdownOpen = false;
  rolBusqueda = '';

  get rolesFiltrados(): { label: string; value: UserRole; descripcion: string }[] {
    const q = this.rolBusqueda.trim().toLocaleLowerCase('es');
    if (!q) return this.roles;
    return this.roles.filter(r =>
      r.label.toLocaleLowerCase('es').includes(q) ||
      r.descripcion.toLocaleLowerCase('es').includes(q));
  }

  get rolLabel(): string {
    return this.roles.find(r => r.value === this.rolSeleccionado)?.label ?? 'Seleccioná un rol';
  }

  toggleRolesDropdown(): void {
    this.rolesDropdownOpen = !this.rolesDropdownOpen;
    this.rolBusqueda = '';
  }

  cerrarRolesDropdown(): void {
    this.rolesDropdownOpen = false;
    this.rolBusqueda = '';
  }

  seleccionarRol(value: UserRole, event?: Event): void {
    event?.stopPropagation();
    this.usuarioForm.patchValue({ rol: value });
    this.f['rol'].markAsTouched();
    this.onRolChange();
    this.cerrarRolesDropdown();
  }

  get descripcionRol(): string {
    return this.roles.find(r => r.value === this.rolSeleccionado)?.descripcion ?? '';
  }

  get rolEsAdmin(): boolean {
    return this.rolSeleccionado === 'Administrador';
  }

  get resumenPermisos(): string {
    const total = this.rolEsAdmin ? this.permisos.length : this.permisosSeleccionados.size;
    return `${total} de ${this.permisos.length} módulos habilitados`;
  }

  get esTecnicoExterno(): boolean {
    return this.f['rol']?.value === 'Técnico Externo';
  }

  tienePermisoSeleccionado(permiso: PermisoKey): boolean {
    return this.rolEsAdmin || this.permisosSeleccionados.has(permiso);
  }

  togglePermiso(permiso: PermisoKey, marcado: boolean): void {
    if (this.rolEsAdmin) return;
    if (marcado) this.permisosSeleccionados.add(permiso);
    else this.permisosSeleccionados.delete(permiso);
  }

  onRolChange(): void {
    this.permisosSeleccionados = new Set(permisosPorRol(this.rolSeleccionado));
  }

  aplicarPermisosRol(): void {
    if (this.rolEsAdmin) return;
    this.onRolChange();
    this.showToast('success', 'Permisos sugeridos del rol aplicados.');
  }

  togglePermisos(): void {
    this.permisosExpandidos = !this.permisosExpandidos;
  }

  readonly porId = porId;
  readonly tabla = new Tabla<Usuario>({
    nombre: u => u.nombre, usuario: u => u.nombreUsuario, email: u => u.email, rol: u => u.rol,
    tecnico: u => u.rol === 'Técnico Externo' ? this.nombreTecnico(u.tecnicoId) : '', estado: u => u.activo ? 'Activo' : 'Inactivo'
  });

  get filas(): Usuario[] {
    return this.tabla.ver(this.usuariosFiltrados, this.busqueda);
  }

  get usuariosFiltrados(): Usuario[] {
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return this.usuarios;
    return this.usuarios.filter(u =>
      u.nombre.toLowerCase().includes(q) ||
      u.nombreUsuario.toLowerCase().includes(q) ||
      (u.email?.toLowerCase().includes(q) ?? false) ||
      u.rol.toLowerCase().includes(q)
    );
  }

  constructor(
    private service: UsuariosService,
    private tecnicosService: TecnicosService,
    private authService: AuthService,
    private fb: FormBuilder
  ) {
    alHaberNovedades(() => this.loadUsuarios());
  }

  ngOnInit(): void {
    this.currentUserId = this.authService.getCurrentUserId();
    this.esAdmin = this.authService.getCurrentUserRole() === 'Administrador';
    this.tecnicos = this.tecnicosService.getAll().filter(t => t.activo);
    this.loadUsuarios();
    this.initForm();
  }

  private loadUsuarios(): void {
    this.usuarios = this.service.getAll();
  }

  get f() { return this.usuarioForm.controls; }

  private initForm(usuario?: Usuario): void {
    const isNew = !this.editingId;
    const rolInicial = usuario?.rol ?? 'Recepcionista';
    const nombre = dividirNombreCompleto(usuario?.nombre);
    this.permisosSeleccionados = new Set(usuario?.permisos ?? permisosPorRol(rolInicial));
    this.permisosExpandidos = true;
    this.usuarioForm = this.fb.group({
      nombre:           [nombre.nombre, Validators.required],
      apellido:         [nombre.apellido, Validators.required],
      nombreUsuario:    [usuario?.nombreUsuario    ?? '', Validators.required],
      email:            [usuario?.email            ?? ''],
      password:         ['', isNew
        ? [Validators.required, Validators.minLength(LARGO_MINIMO_PASSWORD)]
        : [Validators.minLength(LARGO_MINIMO_PASSWORD)]],
      rol:              [rolInicial, Validators.required],
      tecnicoId:        [usuario?.tecnicoId        ?? null],
      activo:           [usuario?.activo           ?? true]
    });
  }

  openNew(): void {
    this.editingId = null;
    this.initForm();
    this.dialogVisible = true;
  }

  editUsuario(usuario: Usuario): void {
    this.editingId = usuario.id;
    this.initForm(usuario);
    this.dialogVisible = true;
  }

  async saveUsuario(): Promise<void> {
    if (this.usuarioForm.invalid) {
      this.usuarioForm.markAllAsTouched();
      return;
    }
    const fv = this.usuarioForm.value;
    const permisos = this.rolEsAdmin
      ? permisosPorRol('Administrador')
      : [...this.permisosSeleccionados];
    const nombreCompleto = unirNombreApellido(fv.nombre, fv.apellido);
    const request: UsuarioRequest = {
      nombre:        nombreCompleto,
      nombreUsuario: fv.nombreUsuario,
      email:         fv.email || undefined,
      rol:           fv.rol,
      permisos,
      tecnicoId:     fv.rol === 'Técnico Externo' ? (fv.tecnicoId ?? undefined) : undefined,
      activo:        fv.activo
    };
    if (fv.password) request.password = fv.password;

    const isNew = !this.editingId;
    try {
      isNew ? await this.service.create(request) : await this.service.update(this.editingId!, request);
      // Si el usuario se editó a sí mismo, la sesión refleja los permisos al instante.
      if (!isNew && this.editingId === this.currentUserId) {
        this.authService.setSession(
          request.nombre,
          request.rol,
          this.currentUserId,
          request.tecnicoId,
          permisos
        );
      }
      this.loadUsuarios();
      this.dialogVisible = false;
      this.showToast('success', isNew ? 'Usuario creado.' : 'Usuario actualizado.');
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo guardar el usuario.'));
    }
  }

  async confirmDelete(usuario: Usuario): Promise<void> {
    if (usuario.id === this.currentUserId) {
      this.showToast('error', 'No podés eliminar tu propio usuario.');
      return;
    }
    if (!await this.confirmacion.eliminar('¿Eliminar este usuario?', usuario.nombre)) return;
    try {
      await this.service.delete(usuario.id);
      this.loadUsuarios();
      this.showToast('success', 'Usuario eliminado.');
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo eliminar el usuario.'));
    }
  }

  verDetalle(usuario: Usuario): void {
    this.usuarioDetalle = usuario;
    this.detalleVisible = true;
  }

  cerrarDetalle(): void {
    this.detalleVisible = false;
    this.usuarioDetalle = null;
  }

  async toggleBloqueo(usuario: Usuario): Promise<void> {
    if (!this.esAdmin) {
      this.showToast('error', 'Solo el administrador puede bloquear/desbloquear usuarios.');
      return;
    }
    if (usuario.id === this.currentUserId) {
      this.showToast('error', 'No podés bloquear tu propio usuario.');
      return;
    }
    const nuevoEstado = !usuario.activo;
    await this.service.update(usuario.id!, {
      ...usuario,
      activo: nuevoEstado
    });
    if (usuario.lockedUntil) await this.service.desbloquear(usuario.id);
    this.loadUsuarios();
    this.showToast('success', `Usuario ${nuevoEstado ? 'desbloqueado' : 'bloqueado'} correctamente.`);
  }

  async cambiarPassword(usuario: Usuario): Promise<void> {
    if (!this.esAdmin) {
      this.showToast('error', 'Solo el administrador puede cambiar contraseñas.');
      return;
    }
    if (usuario.id === this.currentUserId) {
      this.showToast('error', 'No podés cambiar tu propia contraseña desde aquí; usá el cambio en el perfil.');
      return;
    }
    const nuevaPassword = prompt(`Ingresá la nueva contraseña para "${usuario.nombre}":`);
    if (!nuevaPassword || nuevaPassword.trim().length < LARGO_MINIMO_PASSWORD) {
      this.showToast('error', `La contraseña debe tener al menos ${LARGO_MINIMO_PASSWORD} caracteres.`);
      return;
    }
    await this.service.update(usuario.id!, {
      ...usuario,
      password: nuevaPassword.trim()
    });
    if (usuario.lockedUntil) await this.service.desbloquear(usuario.id);
    this.loadUsuarios();
    this.showToast('success', `Contraseña de "${usuario.nombre}" actualizada.`);
  }

  getIntentosRestantes(usuario: Usuario): number {
    const max = 3;
    const actual = usuario.loginAttempts ?? 0;
    return Math.max(0, max - actual);
  }

  estaBloqueado(usuario: Usuario): boolean {
    if (!this.esAdmin) return false;
    return this.service.estaBloqueado(usuario);
  }

  esPropioUsuario(usuario: Usuario): boolean {
    return usuario.id === this.currentUserId;
  }

  getRolBadge(rol: string): string {
    if (rol === 'Administrador')   return 'badge--purple';
    if (rol === 'Técnico Interno') return 'badge--teal';
    if (rol === 'Técnico Externo') return 'badge--orange';
    return 'badge--blue';
  }

  nombreTecnico(tecnicoId?: number): string {
    if (!tecnicoId) return '—';
    return this.tecnicos.find(t => t.id === tecnicoId)?.nombre ?? '—';
  }

  closeDialog(): void { this.dialogVisible = false; }

  private showToast(type: 'success' | 'error', message: string): void {
    this.avisos.mostrar(type, message);
  }
}
