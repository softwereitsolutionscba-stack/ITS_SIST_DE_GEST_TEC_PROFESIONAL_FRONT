import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';
import { CatalogoEquiposService } from '../../../../core/services/catalogo-equipos.service';
import { WorkOrder } from '../../work-order.service';
import { NewWorkOrderComponent } from './new-work-order.component';

describe('NewWorkOrderComponent', () => {
  let component: NewWorkOrderComponent;
  let fixture: ComponentFixture<NewWorkOrderComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [NewWorkOrderComponent],
      imports: [ReactiveFormsModule, RouterTestingModule],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(NewWorkOrderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('muestra nombre y apellido separados en el cliente vinculado', () => {
    (component as any).clienteSeleccionado = { nombre: 'Ana Torres Ruiz' };

    expect(component.nombreClienteVinculado).toBe('Ana');
    expect(component.apellidoClienteVinculado).toBe('Torres Ruiz');
  });

  it('vincula la orden con un cliente ya registrado en el sistema', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres', email: 'ana@example.com', telefono: '3511111111', activo: true
    });

    component.abrirListadoClientes();
    expect(component.listadoClientesAbierto).toBeTrue();
    expect(component.clientesRegistrados.map(c => c.id)).toContain(cliente.id);

    component.elegirClienteRegistrado(cliente);

    expect(component.clienteSeleccionado?.id).toBe(cliente.id);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    expect(component.f['telefono'].value).toBe('3511111111');
  });

  it('inicia la contraseña del equipo en "Sin contraseña"', () => {
    expect(component.f['tieneContrasena'].value).toBeFalse();
    expect(component.f['pin'].value).toBe('');
  });

  it('borra el valor anterior al elegir "Sin contraseña"', () => {
    component.form.patchValue({ tipoBloqueo: 'Contraseña', tieneContrasena: true, pin: 'clave-vieja' });

    component.f['tieneContrasena'].setValue(false);
    component.onTieneContrasenaChange();

    expect(component.f['pin'].value).toBe('');
  });

  it('arranca sin accesorios y limpia el texto al desmarcar el check', () => {
    expect(component.f['accesoriosHabilitados'].value).toBeFalse();

    component.form.patchValue({ accesoriosHabilitados: true, accesorios: 'Cargador' });
    component.onAccesoriosHabilitadosChange(false);

    expect(component.f['accesoriosHabilitados'].value).toBeFalse();
    expect(component.f['accesorios'].value).toBe('');
  });

  it('considera habilitados los accesorios de órdenes antiguas con texto', () => {
    const orden: WorkOrder = {
      id: 3,
      nro: 3,
      estado: 'Ingresada',
      fecha: '26/11/2026',
      nombre: 'Cliente',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba',
      accesorios: 'Funda'
    };

    (component as any).patchForm(orden);

    expect(component.f['accesoriosHabilitados'].value).toBeTrue();
    expect(component.f['accesorios'].value).toBe('Funda');
  });

  it('acepta miles, descarta decimales y deja el cero como campo vacío', () => {
    const miles = { target: { value: '4.999' } } as unknown as Event;
    component.onImporteInput(miles, 'costoEstimado');
    expect(component.f['costoEstimado'].value).toBe(4999);
    expect(component.valorImporte('costoEstimado')).toBe('4.999');

    const decimalComa = { target: { value: '4999,50' } } as unknown as Event;
    component.onImporteInput(decimalComa, 'costoEstimado');
    expect(component.f['costoEstimado'].value).toBe(4999);

    const decimalPunto = { target: { value: '4999.50' } } as unknown as Event;
    component.onImporteInput(decimalPunto, 'costoEstimado');
    expect(component.f['costoEstimado'].value).toBe(4999);

    const cero = { target: { value: '0' } } as unknown as Event;
    component.onImporteInput(cero, 'sena');
    expect(component.f['sena'].value).toBeNull();
    expect(component.valorImporte('sena')).toBe('');
  });

  it('formatea importes en pesos argentinos', () => {
    expect(component.formatearImporte(4999)).toBe('4.999');
    expect(component.formatearImporte(4999.5)).toBe('4.999,50');
    expect(component.formatearImporte(null)).toBe('');
  });

  it('mantiene la seña recibida separada del valor del presupuesto', () => {
    component.form.patchValue({ costoEstimado: 4999, sena: 1000 });

    expect(component.f['costoEstimado'].value).toBe(4999);
    expect(component.f['sena'].value).toBe(1000);
  });

  it('permite la carga directa con seña y calcula el saldo', () => {
    const monto = { target: { value: '20.000' } } as unknown as Event;
    component.onImporteInput(monto, 'costoTotalManual');
    component.form.patchValue({ sena: 1000 });
    component.onSoloPresupuestoChange(false);

    expect(component.f['soloPresupuesto'].value).toBeFalse();
    expect(component.f['sena'].value).toBe(1000);
    expect(component.saldoPagar).toBe(19000);

    component.onSoloPresupuestoChange(true);
    // La seña ya recibida se conserva al cambiar de modalidad.
    expect(component.f['sena'].value).toBe(1000);
  });

  it('interpreta las ordenes antiguas sin soloPresupuesto como presupuesto', () => {
    const orden: WorkOrder = {
      id: 2,
      nro: 2,
      estado: 'Ingresada',
      fecha: '26/11/2026',
      nombre: 'Cliente',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba',
      costoEstimado: 4999
    };

    (component as any).patchForm(orden);

    expect(component.f['soloPresupuesto'].value).toBeTrue();
  });

  it('deja todos los campos editables al abrir una orden existente', () => {
    const orden: WorkOrder = {
      id: 1,
      nro: 1,
      estado: 'Entregada',
      fecha: '26/11/2026',
      nombre: 'Cliente',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba'
    };

    (component as any).patchForm(orden);

    expect(component.f['tipoEquipo'].enabled).toBeTrue();
    expect(component.f['nombre'].enabled).toBeTrue();
    expect(component.f['costoEstimado'].enabled).toBeTrue();
    expect(component.ordenBloqueada).toBeFalse();
  });

  it('filtra las marcas registradas mientras se escribe', () => {
    component.marcas = ['Apple', 'Motorola', 'Samsung'];

    component.form.patchValue({ marca: 'sam' });
    expect(component.marcasFiltradas).toEqual(['Samsung']);
    expect(component.marcaNueva).toBe('sam');

    component.form.patchValue({ marca: 'Samsung' });
    expect(component.marcaNueva).toBeNull();
  });

  it('carga una marca nueva con el mismo botón verde que el equipo', async () => {
    component.marcas = ['Samsung'];
    component.marcaDropdownOpen = true;
    component.form.patchValue({ marca: 'Xiaomi' });

    expect(component.marcaNueva).toBe('Xiaomi');
    await component.cargarNuevaMarca();

    expect(component.f['marca'].value).toBe('Xiaomi');
    expect(component.marcas).toContain('Xiaomi');
    expect(component.marcaDropdownOpen).toBeFalse();
    expect(TestBed.inject(CatalogoEquiposService).getMarcas('Celular')).toContain('Xiaomi');
  });

  it('muestra "Cargar nuevo modelo" solo si el modelo no está registrado', () => {
    component.modelos = ['Galaxy A54'];
    component.form.patchValue({ modelo: 'Galaxy A54' });
    expect(component.modeloNuevo).toBeNull();

    component.form.patchValue({ modelo: 'Galaxy A56' });
    expect(component.modeloNuevo).toBe('Galaxy A56');
  });

  it('carga un modelo nuevo con el botón verde y lo guarda en el catálogo', async () => {
    component.modelos = ['Galaxy A54'];
    component.modeloDropdownOpen = true;
    component.form.patchValue({ marca: 'Samsung', modelo: 'Galaxy A56' });

    await component.cargarNuevoModelo();

    expect(component.f['modelo'].value).toBe('Galaxy A56');
    expect(component.modelos).toContain('Galaxy A56');
    expect(component.modeloDropdownOpen).toBeFalse();
    expect(TestBed.inject(CatalogoEquiposService).getModelos('Celular', 'Samsung')).toContain('Galaxy A56');
  });

  it('carga el tipo de equipo escribiéndolo sin el campo "Especificá el dispositivo"', async () => {
    expect(fixture.nativeElement.querySelector('input[formcontrolname="tipoEquipoOtro"]')).toBeNull();

    component.tipoEquipoDropdownOpen = true;
    component.tipoEquipoBusqueda = 'Televisor';
    await component.cargarNuevoEquipo();

    expect(component.f['tipoEquipo'].value).toBe('Televisor');
    expect(component.tiposEquipo).toContain('Televisor');
    expect(component.tipoEquipoDropdownOpen).toBeFalse();
  });

  it('crea un tipo de equipo nuevo desde "Otro"', async () => {
    component.tiposEquipo = ['Celular', 'PC', 'Notebook', 'Tablet', 'Impresora'];
    component.form.patchValue({ tipoEquipo: 'Otro', tipoEquipoOtro: 'Televisor' });

    expect(component.tipoEquipoNuevo).toBe('Televisor');
    await component.crearTipoEquipo();

    expect(component.f['tipoEquipo'].value).toBe('Televisor');
    expect(component.f['tipoEquipoOtro'].value).toBe('');
    expect(component.tiposEquipo).toContain('Televisor');
  });

  it('selecciona Otro desde el desplegable de tipo de equipo', () => {
    component.tipoEquipoDropdownOpen = true;
    component.form.patchValue({ tipoEquipo: 'Celular', tipoEquipoOtro: 'Viejo' });

    component.seleccionarTipoEquipo('Otro');

    expect(component.f['tipoEquipo'].value).toBe('Otro');
    expect(component.f['tipoEquipoOtro'].value).toBe('');
    expect(component.tipoEquipoDropdownOpen).toBeFalse();
  });

  it('muestra el botón Otro solo cuando el tipo buscado no existe', () => {
    component.tiposEquipo = ['Celular', 'PC'];

    component.tipoEquipoBusqueda = '';
    expect(component.tipoEquipoNuevoBuscado).toBeNull();

    component.tipoEquipoBusqueda = 'Celular';
    expect(component.tipoEquipoNuevoBuscado).toBeNull();
    expect(component.tiposEquipoFiltrados).toEqual(['Celular']);

    component.tipoEquipoBusqueda = 'Smartwatch';
    expect(component.tipoEquipoNuevoBuscado).toBe('Smartwatch');
    expect(component.tiposEquipoFiltrados).toEqual([]);
  });

  it('mantiene fecha y seña al cambiar solo entre valor del presupuesto y sin costo', () => {
    component.form.patchValue({ fechaEntrega: '2026-12-15', sena: 1000 });

    component.onSinCostoChange(true);
    expect(component.f['fechaEntrega'].value).toBe('2026-12-15');
    expect(component.f['sena'].value).toBe(1000);

    component.onSinCostoChange(false);
    expect(component.f['fechaEntrega'].value).toBe('2026-12-15');
    expect(component.f['sena'].value).toBe(1000);
  });

  it('muestra el almanaque de fecha estimada de entrega de forma obligatoria', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-fecha-entrega-picker')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('input[formcontrolname="fechaEntregaHabilitada"]')).toBeNull();
    expect(component.f['fechaEntrega'].hasError('required')).toBeTrue();

    component.setFechaEntrega('2027-01-20');
    fixture.detectChanges();

    expect(component.f['fechaEntrega'].value).toBe('2027-01-20');
    expect(component.f['fechaEntrega'].valid).toBeTrue();
  });

  it('usa los días configurables y conserva los valores guardados en la orden', () => {
    component.diasPresupuesto = [10, 20];
    component.form.patchValue({ diasPresupuesto: 45 });
    expect(component.diasPresupuestoOpciones).toEqual([10, 20, 45]);

    const orden: WorkOrder = {
      id: 2,
      nro: 2,
      estado: 'Presupuestada',
      fecha: '26/11/2026',
      nombre: 'Cliente',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba',
      diasPresupuesto: 15,
      fechaEntrega: '2026-12-10'
    };

    (component as any).patchForm(orden);

    expect(component.f['diasPresupuesto'].value).toBe(15);
    expect(component.f['fechaEntrega'].value).toBe('2026-12-10');
    expect(component.diasPresupuestoOpciones).toEqual([10, 15, 20]);
  });

  it('separa nombre y apellido al editar una orden guardada con el nombre completo', () => {
    const orden: WorkOrder = {
      id: 4,
      nro: 4,
      estado: 'Ingresada',
      fecha: '26/11/2026',
      nombre: 'Juan Pérez Gómez',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba'
    };

    (component as any).patchForm(orden);

    expect(component.f['nombre'].value).toBe('Juan');
    expect(component.f['apellido'].value).toBe('Pérez Gómez');
  });

  it('fija el valor en 0 al marcar "Sin costo" con un valor configurado', () => {
    component.costoPresupuestoPorDefecto = 4999;
    component.sinCostoPresupuestoPorDefecto = false;
    component.form.patchValue({ costoEstimado: 4999 });

    component.f['sinCosto'].setValue(true);
    component.onSinCostoChange();

    expect(component.f['costoEstimado'].value).toBe(0);
    expect(component.valorImporte('costoEstimado')).toBe('');
  });

  it('precarga el costo configurado para nuevas órdenes', () => {
    component.costoPresupuestoPorDefecto = 2500;
    component.sinCostoPresupuestoPorDefecto = false;

    (component as any).initForm();

    expect(component.f['costoEstimado'].value).toBe(2500);
    expect(component.valorImporte('costoEstimado')).toBe('2.500');
  });

  it('reaplica el valor y los días configurados; el valor de presupuesto puede editarse', () => {
    component.costoPresupuestoPorDefecto = 7500;
    component.sinCostoPresupuestoPorDefecto = false;
    component.diasPresupuestoPorDefecto = 15;
    (component as any).initForm();
    component.form.patchValue({
      soloPresupuesto: true,
      costoEstimado: 999,
      diasPresupuesto: 90,
      sinCosto: true
    });

    (component as any).aplicarValoresPresupuestoConfigurados();

    expect(component.f['costoEstimado'].value).toBe(7500);
    expect(component.f['diasPresupuesto'].value).toBe(15);
    expect(component.f['sinCosto'].value).toBeFalse();
    expect(component.f['costoEstimado'].disabled).toBeFalse();
    expect(component.f['diasPresupuesto'].disabled).toBeTrue();

    component.onSoloPresupuestoChange(false);

    expect(component.f['costoEstimado'].enabled).toBeTrue();
    expect(component.f['diasPresupuesto'].enabled).toBeTrue();
  });

  it('precarga "Sin costo" cuando la configuración así lo indica', () => {
    component.costoPresupuestoPorDefecto = 9999;
    component.sinCostoPresupuestoPorDefecto = true;

    (component as any).initForm();

    expect(component.f['sinCosto'].value).toBeTrue();
    expect(component.f['costoEstimado'].value).toBe(0);
  });

  it('restaura el valor anterior al pasar de "Sin costo" a "Costo estimado"', () => {
    component.costoPresupuestoPorDefecto = 4999;
    component.sinCostoPresupuestoPorDefecto = false;
    component.form.patchValue({ costoEstimado: 4999 });

    component.onSinCostoChange(true);
    component.onSinCostoChange(false);

    expect(component.f['sinCosto'].value).toBeFalse();
    expect(component.f['costoEstimado'].value).toBe(4999);
    expect(component.valorImporte('costoEstimado')).toBe('4.999');
  });

  it('recupera el check de presupuesto general de la orden', () => {
    const orden: WorkOrder = {
      id: 5,
      nro: 5,
      estado: 'Presupuestada',
      fecha: '26/11/2026',
      nombre: 'Cliente',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba',
      presupuestoGeneral: true
    };

    (component as any).patchForm(orden);

    expect(component.f['presupuestoGeneral'].value).toBeTrue();
  });

  it('muestra "Deja SIM / Deja SD" solo para celular o tablet', () => {
    component.form.patchValue({ tipoEquipo: 'Celular' });
    expect(component.mostrarOpcionesSim).toBeTrue();

    component.form.patchValue({ tipoEquipo: 'Tablet' });
    expect(component.mostrarOpcionesSim).toBeTrue();

    component.form.patchValue({ tipoEquipo: 'PC' });
    expect(component.mostrarOpcionesSim).toBeFalse();
  });

  it('permite marcar ambas opciones y las limpia al cambiar a otro equipo', () => {
    component.form.patchValue({ tipoEquipo: 'Tablet', dejaSim: true, dejaMicroSD: true });
    expect(component.f['dejaSim'].value).toBeTrue();
    expect(component.f['dejaMicroSD'].value).toBeTrue();

    component.seleccionarTipoEquipo('PC');

    expect(component.f['dejaSim'].value).toBeFalse();
    expect(component.f['dejaMicroSD'].value).toBeFalse();
  });

  it('recupera la política de aceptación guardada en la orden', () => {
    const orden: WorkOrder = {
      id: 3,
      nro: 3,
      estado: 'Presupuestada',
      fecha: '26/11/2026',
      nombre: 'Cliente',
      telefono: '3510000000',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'Prueba',
      sinCostoPresupuesto: true,
      politicaPresupuesto: 'noCobrar',
      costoEstimado: 0,
      diasPresupuesto: 15
    };

    (component as any).patchForm(orden);

    expect(component.f['sinCosto'].value).toBeTrue();
    expect(component.f['politicaPresupuesto'].value).toBe('noCobrar');
    expect(component.f['costoEstimado'].value).toBe(0);
  });

  it('pasa el nombre completo escrito al crear un cliente nuevo', () => {
    component.clienteBusqueda = 'Ana Torres Ruiz';

    component.marcarCrearNuevo();

    expect(component.crearClienteAlGuardar).toBeTrue();
    // Se separa en nombre y apellido: "Ana Torres" + "Ruiz"
    expect(component.f['nombre'].value).toBe('Ana Torres');
    expect(component.f['apellido'].value).toBe('Ruiz');
  });

  it('muestra el valor del presupuesto tanto en carga directa como en presupuesto', () => {
    component.form.patchValue({ soloPresupuesto: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('select[formcontrolname="politicaPresupuesto"]')).toBeTruthy();

    component.form.patchValue({ soloPresupuesto: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('select[formcontrolname="politicaPresupuesto"]')).toBeTruthy();
  });

  it('rechaza importes cargados menores a 100', () => {
    const toast = spyOn(component as any, 'showToast');
    const input = { target: { value: '99' } } as unknown as Event;

    component.onImporteInput(input, 'costoEstimado');

    expect((component as any).validarImportesCarga()).toBeFalse();
    expect(toast).toHaveBeenCalledWith('error', jasmine.stringMatching(/100 o más/));
  });

  it('acepta importes enteros desde 100 y sin seña', () => {
    const cargo = { target: { value: '100' } } as unknown as Event;
    const sinSena = { target: { value: '0' } } as unknown as Event;

    component.onImporteInput(cargo, 'costoEstimado');
    component.onImporteInput(sinSena, 'sena');

    expect(component.f['costoEstimado'].value).toBe(100);
    expect(component.f['sena'].value).toBeNull();
    expect((component as any).validarImportesCarga()).toBeTrue();
  });

  it('muestra observaciones antes que la falla y el aviso de descuento al cobrar el presupuesto', () => {
    component.form.patchValue({ politicaPresupuesto: 'cobrar' });
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const etiquetas = Array.from(raiz.querySelectorAll('label'))
      .map(etiqueta => etiqueta.textContent.trim());
    const observaciones = etiquetas.indexOf('Observaciones al ingresar');
    const falla = etiquetas.findIndex(etiqueta => etiqueta.startsWith('Falla a reparar/presupuestar'));

    expect(observaciones).toBeGreaterThan(-1);
    expect(falla).toBeGreaterThan(observaciones);
    expect(etiquetas).toContain('¿SE COBRA EL PRESUPUESTO?');

    const notas = Array.from(raiz.querySelectorAll('.field-hint--fijo'))
      .map(nota => nota.textContent.trim());
    expect(notas.some(nota => nota.includes('se descuenta del costo final'))).toBeTrue();
  });

  it('limita los tipos de bloqueo según el equipo', () => {
    component.form.patchValue({ tipoEquipo: 'Celular' });
    expect(component.tiposBloqueoDisponibles)
      .toEqual(['Sin bloqueo', 'PIN', 'Patrón', 'Contraseña', 'Huella digital']);

    component.form.patchValue({ tipoEquipo: 'Tablet' });
    expect(component.tiposBloqueoDisponibles.length).toBe(5);

    component.form.patchValue({ tipoEquipo: 'Notebook', tipoBloqueo: 'Patrón' });
    component.onTipoEquipoChange();
    expect(component.tiposBloqueoDisponibles).toEqual(['Sin bloqueo', 'PIN', 'Contraseña']);
    expect(component.f['tipoBloqueo'].value).toBe('Sin bloqueo');
  });

  it('genera el rótulo de cada accesorio con el DNI y el número de orden', () => {
    component.nroOrden = 1003;
    component.form.patchValue({
      accesoriosHabilitados: true,
      accesorios: 'Cargador, Funda\nauriculares',
      dni: '30123456'
    });

    expect(component.accesoriosRotuladosPreview).toEqual([
      'Cargador (CTE: 30123456 / ORD:1003)',
      'Funda (CTE: 30123456 / ORD:1003)',
      'auriculares (CTE: 30123456 / ORD:1003)'
    ]);
  });

  it('acomoda los accesorios en el textarea uno por línea con el rótulo entre paréntesis', () => {
    component.nroOrden = 1003;
    component.form.patchValue({
      accesoriosHabilitados: true,
      accesorios: 'Cargador, Funda; auriculares',
      dni: '30123456'
    });

    component.formatearAccesorios();

    expect(component.f['accesorios'].value).toBe(
      'Cargador (CTE: 30123456 / ORD:1003)\n' +
      'Funda (CTE: 30123456 / ORD:1003)\n' +
      'auriculares (CTE: 30123456 / ORD:1003)'
    );
    // Idempotente: no duplica el rótulo si se vuelve a formatear.
    component.formatearAccesorios();
    expect(component.f['accesorios'].value.split('CTE:').length - 1).toBe(3);
  });

  it('usa el costo total escrito y le descuenta la seña', () => {
    component.form.patchValue({
      costoTotalManual: 16000,
      sena: 2000,
      politicaPresupuesto: 'noCobrar'
    });

    expect(component.costoTotal).toBe(16000);
    expect(component.saldoPagar).toBe(14000);
  });

  it('descuenta el presupuesto del saldo cuando la política es cobrar', () => {
    component.onCobrarPresupuestoHabilitadoChange(true);
    component.form.patchValue({
      costoTotalManual: 16000,
      costoEstimado: 10000,
      sena: 2000,
      politicaPresupuesto: 'cobrar'
    });

    expect(component.costoTotal).toBe(16000);
    expect(component.presupuestoDescontable).toBe(10000);
    expect(component.saldoPagar).toBe(4000);
  });

  it('el costo total empieza en cero', () => {
    expect(component.costoTotal).toBe(0);
  });

  it('el total suma monto inicial y costo total, y resta la seña', () => {
    component.form.patchValue({
      cobrarCostoMinimo: true,
      costoMinimoReparacion: 20000,
      costoTotalManual: 65000,
      sena: 10000,
      politicaPresupuesto: 'noCobrar'
    });

    expect(component.montoTotalCalculado).toBe(75000);
    expect(component.saldoPagar).toBe(75000);
  });

  it('el total excluye el monto inicial si no está habilitado', () => {
    component.form.patchValue({
      cobrarCostoMinimo: false,
      costoMinimoReparacion: 20000,
      costoTotalManual: 65000,
      sena: 10000,
      politicaPresupuesto: 'noCobrar'
    });

    expect(component.montoTotalCalculado).toBe(55000);
  });

  it('no suma el monto inicial ni descuenta presupuesto si los checks están apagados', () => {
    component.cobrarPresupuestoHabilitado = false;
    component.form.patchValue({
      cobrarCostoMinimo: false,
      costoMinimoReparacion: 20000,
      costoTotalManual: 35000,
      costoEstimado: 35000,
      sena: 10000,
      politicaPresupuesto: 'cobrar'
    });

    expect(component.presupuestoDescontable).toBe(0);
    expect(component.montoTotalCalculado).toBe(25000);
  });

  it('suma el recargo por urgencia al total', () => {
    component.recargoUrgenciaTipo = 'porcentaje';
    component.recargoUrgenciaValor = 10;
    component.form.patchValue({
      cobrarCostoMinimo: true,
      costoMinimoReparacion: 20000,
      costoTotalManual: 65000,
      sena: 10000,
      urgente: true,
      politicaPresupuesto: 'noCobrar'
    });

    expect(component.montoTotalCalculado).toBe(82500);
  });

  it('descuenta el presupuesto solo si la política es cobrar', () => {
    component.onCobrarPresupuestoHabilitadoChange(true);
    component.form.patchValue({
      soloPresupuesto: true,
      costoEstimado: 10000,
      politicaPresupuesto: 'cobrar'
    });
    expect(component.presupuestoDescontable).toBe(10000);

    component.form.patchValue({ politicaPresupuesto: 'noCobrar' });
    expect(component.presupuestoDescontable).toBe(0);
  });

  it('arranca cobrando el costo mínimo y lo desactiva con el check', () => {
    expect(component.f['cobrarCostoMinimo'].value).toBeTrue();

    component.onCobrarCostoMinimoChange(false);
    expect(component.f['cobrarCostoMinimo'].value).toBeFalse();
  });

  it('avisa que hay cambios sin guardar solo si la persona modificó algo', () => {
    expect(component.tieneCambiosSinGuardar()).toBeFalse();

    component.recordarInicio();
    component.form.patchValue({ falla: 'No enciende' });
    expect(component.tieneCambiosSinGuardar()).toBeTrue();

    component.form.patchValue({ falla: '' });
    expect(component.tieneCambiosSinGuardar()).toBeFalse();
  });

  it('conserva el costo total al reabrir y guardar una orden con seña, presupuesto y recargo', () => {
    const orden = {
      id: 1, nro: 1, estado: 'Ingresada', fecha: '05/12/2026', nombre: 'Ana Torres', telefono: '351', tipoEquipo: 'Notebook', marca: 'Acer', falla: 'x',
      soloPresupuesto: true, politicaPresupuesto: 'cobrar', cobrarCostoMinimo: false,
      costoEstimado: 10000, sena: 5000, costoTotalCalculado: 20000, montoTotal: 5000, saldoPagar: 5000
    } as unknown as WorkOrder;

    (component as any).patchForm(orden);
    expect(component.costoTotal).toBe(20000);
    expect(component.montoTotalCalculado).toBe(5000);

    // Lo que se guardó la segunda vez vuelve a dar lo mismo.
    (component as any).patchForm({ ...orden, costoTotalCalculado: component.costoTotal, montoTotal: component.montoTotalCalculado });
    expect(component.costoTotal).toBe(20000);
    expect(component.montoTotalCalculado).toBe(5000);
  });

  it('la lista de control distingue sí, no y «no se comprobó», y cuenta como cambio sin guardar', () => {
    component.recordarInicio();
    component.responderControl('pantalla', 'si');
    component.responderControl('audio', 'no');
    expect(component.tieneCambiosSinGuardar()).toBeTrue();
    component.responderControl('audio');
    expect(component.listaControl).toEqual({ pantalla: 'si' });
    component.responderControl('pantalla');
    expect(component.tieneCambiosSinGuardar()).toBeFalse();
  });

  it('en una orden nueva la clave se ve mientras se carga', () => {
    expect(component.pinOculto).toBeFalse();
    expect(component.ordenGuardada).toBeNull();
  });
});
