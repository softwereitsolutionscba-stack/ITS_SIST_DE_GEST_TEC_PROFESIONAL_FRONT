import { ConfirmacionService } from '../../../core/ui/confirmacion.service';
import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Cliente } from '../cliente.model';
import { ClientesYEmpresasService } from '../clientes.service';
import { dividirNombreCompleto, dividirNombreParaAlta, unirNombreApellido } from '../../../core/utils/nombres.utils';
import { mensajeDeError } from '../../../core/datos/api.service';

@Component({
  standalone: false,
  selector: 'app-cliente-form',
  templateUrl: './cliente-form.component.html',
  styleUrls: ['./cliente-form.component.scss']
})
export class ClienteFormComponent implements OnInit {
  @Input() cliente?: Cliente;
  @Input() nombreInicial = '';
  @Input() tipoInicial: 'cliente' | 'empresa' = 'cliente';
  @Output() saved = new EventEmitter<Cliente>();
  /** Eligió usar un cliente que ya estaba cargado. Sin escucharlo, llega por `saved`. */
  @Output() existente = new EventEmitter<Cliente>();
  @Output() cancelled = new EventEmitter<void>();

  private readonly confirmacion = inject(ConfirmacionService);
  private readonly avisados = new Set<string>();
  private revision?: Promise<boolean>;

  form!: FormGroup;
  error = '';
  tipo: 'cliente' | 'empresa' = 'cliente';
  tipoSeleccion: 'cliente' | 'empresa' = 'cliente';

  get f() { return this.form.controls; }
  get esEdicion() { return !!this.cliente; }
  get esEmpresa(): boolean { return this.tipoSeleccion === 'empresa'; }

  constructor(private fb: FormBuilder, private service: ClientesYEmpresasService) {}

  ngOnInit(): void {
    // Cliente nuevo: se reparten los nombres y apellidos escritos en el
    // buscador en sus campos correspondientes (1 o 2 de cada uno).
    const nombreCompleto = this.cliente
      ? {
          nombre: this.cliente.nombres || dividirNombreCompleto(this.cliente.nombre).nombre,
          apellido: this.cliente.apellido ?? dividirNombreCompleto(this.cliente.nombre).apellido
        }
      : dividirNombreParaAlta(this.nombreInicial);
    this.form = this.fb.group({
      nombre:        [nombreCompleto.nombre, Validators.required],
      apellido:      [nombreCompleto.apellido, Validators.required],
      dni:           [this.cliente?.dni ?? ''],
      email:         [this.cliente?.email     ?? '', [Validators.required, Validators.email]],
      telefono:      [this.cliente?.telefono  ?? '', Validators.required],
      domicilio:     [this.cliente?.domicilio ?? '', Validators.required],
      activo:        [this.cliente?.activo    ?? true],
      tipo:          [this.cliente?.tipo      ?? this.tipoInicial ?? 'cliente', Validators.required],
      razonSocial:   [this.cliente?.razonSocial ?? this.cliente?.nombre ?? this.nombreInicial ?? '', Validators.required],
      contacto:      [this.cliente?.contacto ?? '', Validators.required],
      cuit:          [this.cliente?.cuit ?? '', Validators.required]
    });

    // Todos los datos del cliente/empresa son obligatorios según el tipo.
    const actualizarValidaciones = (tipo: 'cliente' | 'empresa') => {
      const nombreCtrl = this.form.get('nombre');
      const apellidoCtrl = this.form.get('apellido');
      const emailCtrl = this.form.get('email');
      const telefonoCtrl = this.form.get('telefono');
      const domicilioCtrl = this.form.get('domicilio');
      const razonCtrl = this.form.get('razonSocial');
      const contactoCtrl = this.form.get('contacto');
      const cuitCtrl = this.form.get('cuit');

      // Compartidos por ambos tipos
      emailCtrl?.setValidators([Validators.required, Validators.email]);
      telefonoCtrl?.setValidators([Validators.required]);
      domicilioCtrl?.setValidators([Validators.required]);

      if (tipo === 'empresa') {
        nombreCtrl?.setValidators([]);
        apellidoCtrl?.setValidators([]);
        razonCtrl?.setValidators([Validators.required]);
        contactoCtrl?.setValidators([Validators.required]);
        cuitCtrl?.setValidators([Validators.required]);
      } else {
        nombreCtrl?.setValidators([Validators.required]);
        apellidoCtrl?.setValidators([Validators.required]);
        razonCtrl?.setValidators([]);
        contactoCtrl?.setValidators([]);
        cuitCtrl?.setValidators([]);
      }

      nombreCtrl?.updateValueAndValidity();
      apellidoCtrl?.updateValueAndValidity();
      emailCtrl?.updateValueAndValidity();
      telefonoCtrl?.updateValueAndValidity();
      domicilioCtrl?.updateValueAndValidity();
      razonCtrl?.updateValueAndValidity();
      contactoCtrl?.updateValueAndValidity();
      cuitCtrl?.updateValueAndValidity();
    };
    // Tomar el tipo real del formulario (cliente/empresa), no un `tipo` fijo.
    const tipoInicial = (this.cliente?.tipo ?? this.tipoInicial ?? this.form.get('tipo')?.value ?? 'cliente') as 'cliente' | 'empresa';
    this.tipo = tipoInicial;
    this.tipoSeleccion = tipoInicial;
    actualizarValidaciones(tipoInicial);
    this.form.get('tipo')?.valueChanges?.subscribe((t) => {
      this.tipoSeleccion = t as 'cliente' | 'empresa';
      actualizarValidaciones(this.tipoSeleccion);
    });
  }

  /** Avisa si ya existe alguien con ese DNI, CUIT o teléfono. Devuelve true si se eligió usar ese cliente. */
  revisarRepetido(): Promise<boolean> {
    return this.revision ??= this.preguntarRepetido().finally(() => this.revision = undefined);
  }

  private async preguntarRepetido(): Promise<boolean> {
    if (this.esEdicion) return false;
    const { dni, cuit, telefono } = this.form.value;
    const repetido = this.service.buscarRepetido(this.esEmpresa ? { cuit, telefono } : { dni, telefono });
    const clave = `${repetido?.cliente.id}|${repetido?.por}`;
    if (!repetido || this.avisados.has(clave)) return false;
    this.avisados.add(clave);
    const usar = await this.confirmacion.preguntar({
      titulo: 'Este cliente ya está cargado', nombre: repetido.cliente.nombre,
      detalle: `Ya existe con este ${repetido.por}. ¿Usar ese cliente?`, aceptar: 'Usar ese cliente', cancelar: 'Seguir creando'
    });
    if (usar) (this.existente.observed ? this.existente : this.saved).emit(repetido.cliente);
    return usar;
  }

  async onSubmit(): Promise<void> {
    this.error = '';
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (await this.revisarRepetido()) return;
    const fv = this.form.value;
    const nombreFinal = this.tipoSeleccion === 'empresa'
      ? (fv.razonSocial || unirNombreApellido(fv.nombre, fv.apellido))
      : unirNombreApellido(fv.nombre, fv.apellido);
    const request: Partial<Cliente> = {
      nombre: nombreFinal,
      nombres: this.tipoSeleccion === 'cliente' ? (String(fv.nombre ?? '').trim() || undefined) : undefined,
      apellido: this.tipoSeleccion === 'cliente' ? (String(fv.apellido ?? '').trim() || undefined) : undefined,
      dni: this.tipoSeleccion === 'cliente' ? (String(fv.dni ?? '').trim() || undefined) : undefined,
      email: fv.email,
      telefono: fv.telefono,
      domicilio: fv.domicilio || undefined,
      activo: fv.activo,
      tipo: fv.tipo,
      razonSocial: fv.razonSocial || nombreFinal || undefined,
      contacto: this.tipoSeleccion === 'empresa' ? (fv.contacto || undefined) : undefined,
      cuit: fv.cuit || undefined
    };
    try {
      const result = this.esEdicion
        ? await this.service.update(this.cliente!.id, request)
        : await this.service.create(request);
      this.saved.emit(result);
    } catch (error) {
      this.error = mensajeDeError(error, 'No se pudo guardar el cliente/empresa.');
    }
  }

  onCancel(): void {
    this.cancelled.emit();
  }
}
