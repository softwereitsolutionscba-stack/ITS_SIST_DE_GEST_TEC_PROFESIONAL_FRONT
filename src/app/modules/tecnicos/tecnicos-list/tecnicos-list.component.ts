import { alHaberNovedades } from '../../../core/services/novedades.service';
import { AvisosService } from '../../../core/ui/avisos.service';
import { ConfirmacionService } from '../../../core/ui/confirmacion.service';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Tecnico } from '../tecnico.model';
import { TecnicosService, TecnicoRequest } from '../tecnicos.service';
import { WorkOrder, WorkOrderService } from '../../work-order/work-order.service';
import { dividirNombreCompleto, unirNombreApellido } from '../../../core/utils/nombres.utils';
import { linkWhatsApp } from '../../../core/utils/whatsapp.utils';
import { fechaISO } from '../../../core/utils/fechas.utils';
import { porId, Tabla } from '../../../core/ui/tabla';
import { mensajeDeError } from '../../../core/datos/api.service';
type Filtro = 'todos' | 'activos' | 'inactivos';

const ESTADOS_TERMINALES: WorkOrder['estado'][] = ['Entregada', 'Sin Reparación', 'Cancelada', 'Abandonado'];

interface CargaTrabajo {
  activos: number;
  total: number;
  porcentaje: number;
}

@Component({
  standalone: false,
  selector: 'app-tecnicos-list',
  templateUrl: './tecnicos-list.component.html',
  styleUrls: ['./tecnicos-list.component.scss']
})
export class TecnicosListComponent implements OnInit {
  private readonly avisos = inject(AvisosService);
  private readonly confirmacion = inject(ConfirmacionService);

  tecnicos: Tecnico[] = [];
  busqueda = '';
  filtroActivo: Filtro = 'todos';
  dialogVisible = false;
  detalleVisible = false;
  tecnicoDetalle: Tecnico | null = null;
  editingId: number | null = null;
  tecnicoForm!: FormGroup;
  espDropdownOpen = false;

  especialidades: string[] = [];
  private cargaPorTecnico = new Map<number, CargaTrabajo>();

  readonly porId = porId;
  readonly tabla = new Tabla<Tecnico>({
    nombre: t => t.nombre, tipo: t => t.tipo, telefono: t => t.telefono, especialidad: t => t.especialidades.join(', '),
    carga: t => this.cargaDe(t.id).activos, estado: t => t.activo ? 'Activo' : 'Inactivo', ingreso: t => fechaISO(t.fechaIngreso)
  });

  get filas(): Tecnico[] {
    return this.tabla.ver(this.tecnicosFiltrados, this.busqueda, this.filtroActivo);
  }

  get tecnicosFiltrados(): Tecnico[] {
    let lista = this.tecnicos;
    if (this.filtroActivo === 'activos')   lista = lista.filter(t => t.activo);
    if (this.filtroActivo === 'inactivos') lista = lista.filter(t => !t.activo);
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(t =>
      t.nombre.toLowerCase().includes(q) ||
      t.especialidades.some(e => e.toLowerCase().includes(q)) ||
      t.email.toLowerCase().includes(q)
    );
  }

  constructor(
    private service: TecnicosService,
    private workOrderService: WorkOrderService,
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef
  ) {
    alHaberNovedades(() => { this.loadTecnicos(); this.calcularCargaTrabajo(); });
  }

  ngOnInit(): void {
    this.loadTecnicos();
    this.loadEspecialidades();
    this.calcularCargaTrabajo();
    this.initForm();
  }

  private loadTecnicos(): void {
    this.tecnicos = this.service.getAll();
  }

  private calcularCargaTrabajo(): void {
    const ordenes = this.workOrderService.getAll();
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

  private loadEspecialidades(): void {
    this.especialidades = [...this.service.getEspecialidades(), 'Otro'];
  }

  get f() { return this.tecnicoForm.controls; }

  get otroSeleccionado(): boolean {
    return (this.f['especialidades'].value || []).includes('Otro');
  }

  private initForm(tecnico?: Tecnico): void {
    this.espDropdownOpen = false;
    const nombre = dividirNombreCompleto(tecnico?.nombre);
    this.tecnicoForm = this.fb.group({
      nombre:           [nombre.nombre, Validators.required],
      apellido:         [nombre.apellido, Validators.required],
      email:            [tecnico?.email          ?? '', Validators.email],
      telefono:         [tecnico?.telefono       ?? '', Validators.required],
      domicilio:        [tecnico?.domicilio      ?? ''],
      especialidades:   [tecnico?.especialidades ?? []],
      especialidadOtra: [''],
      tipo:             [tecnico?.tipo           ?? 'interno', Validators.required],
      activo:           [tecnico?.activo         ?? true],
      puedeRecibirEquipos: [tecnico?.puedeRecibirEquipos ?? false]
    });
  }

  toggleEspecialidad(esp: string): void {
    const current: string[] = [...(this.f['especialidades'].value || [])];
    const idx = current.indexOf(esp);
    if (idx === -1) current.push(esp);
    else current.splice(idx, 1);
    this.f['especialidades'].setValue(current);
  }

  isEspecialidadSelected(esp: string): boolean {
    return (this.f['especialidades'].value || []).includes(esp);
  }

  get nuevaEspecialidad(): string | null {
    const valor = String(this.f['especialidadOtra']?.value ?? '').trim();
    return valor || null;
  }

  async crearEspecialidad(): Promise<void> {
    const valor = this.nuevaEspecialidad;
    if (!valor) return;

    await this.service.addEspecialidad(valor);
    this.loadEspecialidades();

    const seleccionadas: string[] = [...(this.f['especialidades'].value || [])]
      .map(e => e === 'Otro' ? valor : e);
    if (!seleccionadas.includes(valor)) seleccionadas.push(valor);

    this.f['especialidades'].setValue(seleccionadas);
    this.f['especialidadOtra'].setValue('');
    this.showToast('success', `Especialidad "${valor}" creada correctamente.`);
  }

  getEspecialidadesLabel(): string {
    const sel: string[] = this.f['especialidades'].value || [];
    if (sel.length === 0) return 'Seleccioná especialidades...';
    if (sel.length <= 2) return sel.join(', ');
    return `${sel.length} especialidades seleccionadas`;
  }

  openNew(): void {
    this.editingId = null;
    this.initForm();
    this.dialogVisible = true;
  }

  editTecnico(tecnico: Tecnico): void {
    this.editingId = tecnico.id;
    this.initForm(tecnico);
    this.dialogVisible = true;
  }

  /** Abre WhatsApp con el teléfono del técnico. */
  compartirWhatsApp(tecnico: Tecnico): void {
    if (!tecnico.telefono) return;
    const mensaje = `Hola ${tecnico.nombre}, te contacto del taller.`;
    window.open(linkWhatsApp(tecnico.telefono, mensaje), '_blank', 'noopener');
  }

  async saveTecnico(): Promise<void> {
    if (this.tecnicoForm.invalid) {
      this.tecnicoForm.markAllAsTouched();
      return;
    }
    const fv = this.tecnicoForm.value;
    if (!fv.especialidades || fv.especialidades.length === 0) {
      this.showToast('error', 'Seleccioná al menos una especialidad.');
      return;
    }
    // Si "Otro" está seleccionado y hay texto, reemplazarlo por el texto personalizado
    // y dejarlo asentado en el catálogo para no tener que volver a cargarlo.
    let esps: string[] = [...fv.especialidades];
    if (esps.includes('Otro') && fv.especialidadOtra?.trim()) {
      const nueva = fv.especialidadOtra.trim();
      esps = esps.map(e => e === 'Otro' ? nueva : e);
      await this.service.addEspecialidad(nueva);
      this.loadEspecialidades();
    }
    const request: TecnicoRequest = {
      nombre: unirNombreApellido(fv.nombre, fv.apellido),
      email: fv.email,
      telefono: fv.telefono,
      domicilio: fv.domicilio || undefined,
      especialidades: esps,
      activo: fv.activo,
      tipo: fv.tipo,
      puedeRecibirEquipos: fv.puedeRecibirEquipos === true
    };
    const isNew = !this.editingId;
    try {
      isNew ? await this.service.create(request) : await this.service.update(this.editingId!, request);
      this.loadTecnicos();
      this.dialogVisible = false;
      this.espDropdownOpen = false;
      this.showToast('success', isNew ? 'Técnico creado.' : 'Técnico actualizado.');
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo guardar el técnico.'));
    }
  }

  verDetalle(tecnico: Tecnico): void {
    this.tecnicoDetalle = tecnico;
    this.detalleVisible = true;
  }

  cerrarDetalle(): void {
    this.detalleVisible = false;
    this.tecnicoDetalle = null;
  }

  async toggleBloqueo(tecnico: Tecnico): Promise<void> {
    try {
      const { id, ...request } = tecnico;
      request.activo = !tecnico.activo;
      await this.service.update(id, request);
      tecnico.activo = request.activo;
      this.loadTecnicos();
      this.showToast('success', tecnico.activo ? 'Técnico activado.' : 'Técnico bloqueado.');
      this.cdr.detectChanges();
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo cambiar el estado del técnico.'));
    }
  }

  async confirmDelete(tecnico: Tecnico): Promise<void> {
    if (!await this.confirmacion.eliminar('¿Eliminar este técnico?', tecnico.nombre)) return;
    try {
      await this.service.delete(tecnico.id);
      this.loadTecnicos();
      this.showToast('success', 'Técnico eliminado.');
    } catch (error) {
      this.showToast('error', mensajeDeError(error, 'No se pudo eliminar el técnico.'));
    }
  }

  setFiltro(f: Filtro): void {
    this.filtroActivo = f;
  }

  closeDialog(): void {
    this.dialogVisible = false;
    this.espDropdownOpen = false;
  }

  iniciales(nombre: string): string {
    return nombre.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.avisos.mostrar(type, message);
  }
}
