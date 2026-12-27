import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { ClientesYEmpresasService } from '../../../clientes-y-empresas/clientes.service';
import { WorkOrder, WorkOrderService } from '../../../work-order/work-order.service';
import { PresupuestosService } from '../../presupuestos.service';
import { PresupuestoFormComponent } from './presupuesto-form.component';
import { FechaPipe } from '../../../../core/utils/fecha.pipe';

describe('PresupuestoFormComponent', () => {
  let component: PresupuestoFormComponent;
  let fixture: ComponentFixture<PresupuestoFormComponent>;

  // Mantiene sincronizados el tipo y los checks de una sola opción en las pruebas.
  const marcarTipo = (valor: 'Reparación' | 'Venta de equipo nuevo' | 'Otro' | ''): void => {
    component.form.patchValue({
      tipo: valor,
      tipoReparacion: valor === 'Reparación',
      tipoVentaEquipo: valor === 'Venta de equipo nuevo',
      tipoOtro: valor === 'Otro',
      presupuestoGeneral: valor === 'Otro'
    });
  };

  beforeEach(async () => {
    localStorage.removeItem('st_presupuestos');
    localStorage.removeItem('st_clientes-y-empresas');
    localStorage.removeItem('st_config_presupuesto');
    localStorage.removeItem('st_config_campos_presupuesto');
    localStorage.removeItem('work_orders');
    localStorage.setItem('st_config_presupuesto', JSON.stringify({
      dias: [10, 20, 45],
      diasPorDefecto: 20,
      costoPresupuesto: 2500.5,
      sinCostoPresupuesto: false
    }));

    await TestBed.configureTestingModule({
      declarations: [PresupuestoFormComponent],
      imports: [FechaPipe, ReactiveFormsModule, RouterTestingModule],
      providers: [{
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            paramMap: convertToParamMap({}),
            queryParamMap: convertToParamMap({})
          }
        }
      }],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(PresupuestoFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('st_presupuestos');
    localStorage.removeItem('st_clientes-y-empresas');
    localStorage.removeItem('st_config_presupuesto');
    localStorage.removeItem('st_config_campos_presupuesto');
    localStorage.removeItem('work_orders');
    localStorage.removeItem('tiposEquipo');
  });

  it('usa los días y el valor configurados', () => {
    expect(component.diasOpciones).toEqual([10, 20, 45]);
    expect(component.f['dias'].value).toBe(20);
    expect(component.f['costo'].value).toBe(2500.5);
  });

  it('mantiene la vigencia fija y reaplica el valor configurado al guardar', async () => {
    expect(component.f['costo'].disabled).toBeFalse();
    expect(component.f['sinCosto'].disabled).toBeFalse();
    expect(component.f['dias'].disabled).toBeTrue();

    component.form.patchValue({
      nombre: 'Cliente de prueba',
      costo: 1,
      dias: 45
    });
    await component.guardar();

    expect(component.f['costo'].value).toBe(2500.5);
    expect(component.f['sinCosto'].value).toBeFalse();
    expect(component.f['dias'].value).toBe(20);
    const guardados = JSON.parse(localStorage.getItem('st_presupuestos') ?? '[]');
    expect(guardados[0].costo).toBe(2500.5);
    expect(guardados[0].sinCosto).toBeFalse();
    expect(guardados[0].dias).toBe(20);
  });

  it('permite elegir entre con precio y sin costo cuando hay valor configurado', () => {
    const radios = Array.from(fixture.nativeElement.querySelectorAll('input[name="pf-costo"]') as NodeListOf<HTMLInputElement>);
    expect(radios.every(radio => !radio.disabled)).toBeTrue();

    component.onSinCostoChange(true);
    expect(component.f['sinCosto'].value).toBeTrue();
    expect(component.f['costo'].value).toBe(0);
  });

  it('interpreta punto como miles y coma como decimal', () => {
    const miles = { target: { value: '20.000' } } as unknown as Event;
    component.onImporteInput(miles, 'costo');
    expect(component.f['costo'].value).toBe(20000);

    const decimal = { target: { value: '4.999,50' } } as unknown as Event;
    component.onImporteInput(decimal, 'costo');
    expect(component.f['costo'].value).toBe(4999.5);
    expect(component.formatearImporte(4999.5)).toBe('4.999,50');
  });

  it('vuelve al valor configurado al desmarcar sin costo', () => {
    component.onSinCostoChange(true);
    expect(component.f['sinCosto'].value).toBeTrue();
    expect(component.f['costo'].value).toBe(0);

    component.onSinCostoChange(false);
    expect(component.f['sinCosto'].value).toBeFalse();
    expect(component.f['costo'].value).toBe(2500.5);
    expect(component.f['politica'].value).toBe('cobrar');
  });

  it('al vincular una orden trae solo datos personales, sin opciones técnicas', () => {
    const orden: WorkOrder = {
      id: 7,
      nro: 3,
      estado: 'Presupuestada',
      fecha: '26/11/2026',
      nombre: 'Ana Torres Ruiz',
      telefono: '3510000000',
      tipoEquipo: 'Tablet',
      marca: 'Samsung',
      falla: 'No enciende',
      soloPresupuesto: true,
      sinCostoPresupuesto: true,
      costoEstimado: 0,
      diasPresupuesto: 45,
      politicaPresupuesto: 'noCobrar',
      fechaEntrega: '10/01/2027',
      descripcionPresupuesto: 'Presupuesto de la orden'
    };

    component.aplicarOrden(orden);

    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres Ruiz');
    expect(component.f['telefono'].value).toBe('3510000000');
    expect(component.f['ordenId'].value).toBe(7);
    // Los equipos, productos, servicios, el valor, los días y la política no se trasladan.
    expect(component.f['detalleGeneral'].value).toBe('');
    expect(component.f['sinCosto'].value).toBeFalse();
    expect(component.f['dias'].value).toBe(20);
    expect(component.f['politica'].value).toBe('cobrar');
  });

  it('guarda una venta a consumidor final con el detalle general', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      apellido: 'Torres Ruiz',
      telefono: '3510000000',
      tipo: 'Venta de equipo nuevo',
      consumidorFinal: true,
      detalleGeneral: 'Celular nuevo Galaxy A56'
    });
    marcarTipo('Venta de equipo nuevo');

    await component.guardar();

    expect(spy).toHaveBeenCalled();
    const guardado = spy.calls.mostRecent().args[0];
    expect(guardado.tipo).toBe('Venta de equipo nuevo');
    expect(guardado.consumidorFinal).toBeTrue();
    expect(guardado.detalleGeneral).toBe('Celular nuevo Galaxy A56');
    expect(guardado.detalle).toBe('Celular nuevo Galaxy A56');
  });

  it('la opción única Otro/Presupuesto general guarda ambos conceptos', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      detalleOtro: 'Reparación de pantalla'
    });
    marcarTipo('Otro');

    await component.guardar();

    const guardado = spy.calls.mostRecent().args[0];
    expect(guardado.tipo).toBe('Otro');
    expect(guardado.presupuestoGeneral).toBeTrue();
    expect(guardado.detalleOtro).toBe('Reparación de pantalla');
    expect(guardado.detalleGeneral).toBeUndefined();
    expect(guardado.especificaciones).toBeUndefined();
    expect(guardado.sena).toBeNull();
    expect(guardado.soloPresupuesto).toBeTrue();
  });

  it('guarda la fecha de entrega solo cuando el check está habilitado', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      detalleGeneral: 'Reparación',
      fechaEntregaHabilitada: true,
      fechaEntrega: '2026-12-15'
    });

    await component.guardar();

    const guardado = spy.calls.mostRecent().args[0];
    expect(guardado.fechaEntrega).toBe('2026-12-15');
    expect(guardado.especificaciones).toBeUndefined();
  });

  it('retira por completo Detalle del trabajo a realizar y Especificaciones técnicas', () => {
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('label[for="pf-detalle"]')).toBeNull();
    expect(raiz.querySelector('.pf-specs')).toBeNull();
    expect(raiz.querySelector('.pf-campos-extra')).toBeNull();
    expect(raiz.querySelector('input[formcontrolname="equipo"]')).toBeNull();
    expect(raiz.querySelector('input[formcontrolname="manoObraCobrada"]')).toBeNull();
    expect(raiz.textContent).not.toContain('Especificaciones técnicas');
    expect(raiz.textContent).not.toContain('Visible en el comprobante');
  });

  it('mantiene el catálogo de equipos solo para el mini-formulario de líneas', () => {
    component.tiposEquipo = ['Notebook', 'Celular'];
    component.abrirItemForm('Equipo');
    fixture.detectChanges();

    expect(component.tiposEquipo).toEqual(['Notebook', 'Celular']);
    expect(fixture.nativeElement.querySelector('#pf-equipos-disponibles')).toBeTruthy();
  });

  it('al vincular una orden trae solo los datos personales del cliente', () => {
    const orden: WorkOrder = {
      id: 8,
      nro: 4,
      estado: 'Presupuestada',
      fecha: '26/11/2026',
      nombre: 'Ana Torres',
      telefono: '3510000000',
      dni: '30111222',
      domicilio: 'Calle 1',
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      modelo: 'A56',
      falla: 'No enciende',
      accesorios: 'Cargador',
      observaciones: 'Cliente espera presupuesto',
      descripcionPresupuesto: 'Revisión general',
      costoEstimado: 80000,
      diasPresupuesto: 15
    };

    component.aplicarOrden(orden);

    expect(component.f['ordenId'].value).toBe(8);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    expect(component.f['telefono'].value).toBe('3510000000');
    expect(component.f['dni'].value).toBe('30111222');
    expect(component.f['domicilio'].value).toBe('Calle 1');
    expect(component.f['detalleGeneral'].value).toBe('');
    expect(component.f['costo'].value).toBe(2500.5);
    expect(component.f['dias'].value).toBe(20);
    expect(component.items.length).toBe(0);
  });

  it('toma los datos personales del cliente registrado al vincular su orden', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana@example.com',
      telefono: '3519999999',
      activo: true
    });

    component.aplicarOrden({
      id: 9,
      nro: 5,
      estado: 'Presupuestada',
      fecha: '26/11/2026',
      nombre: 'Ana Torres',
      telefono: '3510000000',
      clienteId: cliente.id,
      tipoEquipo: 'Celular',
      marca: 'Samsung',
      falla: 'No enciende'
    });

    expect(component.f['clienteId'].value).toBe(cliente.id);
    expect(component.f['email'].value).toBe('ana@example.com');
    expect(component.f['telefono'].value).toBe('3519999999');
  });

  it('busca órdenes por número y vincula la seleccionada', () => {
    const orden: WorkOrder = {
      id: 12,
      nro: 27,
      estado: 'Presupuestada',
      fecha: '25/11/2026',
      nombre: 'Ana Torres',
      telefono: '3511111111',
      tipoEquipo: 'Notebook',
      marca: 'Lenovo',
      falla: 'No enciende',
      descripcionPresupuesto: 'Revisión de placa',
      sinCostoPresupuesto: false,
      costoEstimado: 80000,
      diasPresupuesto: 15
    };
    component.ordenes = [orden];

    component.onOrdenBusqueda({ target: { value: '27' } } as unknown as Event);

    expect(component.ordenSugerencias).toEqual([orden]);
    component.seleccionarOrden(orden);

    expect(component.f['ordenId'].value).toBe(12);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    expect(component.f['telefono'].value).toBe('3511111111');
    expect(component.tipoOrdenLabel(orden)).toBe('Presupuesto');
    expect(component.f['detalleGeneral'].value).toBe('');
    expect(component.f['costo'].value).toBe(2500.5);
  });

  it('al elegir un cliente muestra solo sus órdenes de trabajo y tipo presupuesto', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres', email: 'ana@example.com', telefono: '3511111111', activo: true
    });
    const propia: WorkOrder = {
      id: 20, nro: 20, estado: 'Ingresada', fecha: '26/11/2026',
      nombre: 'Ana Torres', telefono: '3511111111', clienteId: cliente.id,
      tipoEquipo: 'Celular', marca: 'Samsung', falla: 'Prueba', soloPresupuesto: true
    };
    const ajena: WorkOrder = {
      id: 21, nro: 21, estado: 'Ingresada', fecha: '26/11/2026',
      nombre: 'Otro Cliente', telefono: '3599999999',
      tipoEquipo: 'Notebook', marca: 'Acer', falla: 'Prueba', soloPresupuesto: false
    };
    component.ordenes = [propia, ajena];
    component.form.patchValue({ clienteId: cliente.id });

    expect(component.ordenesDelCliente).toEqual([propia]);
    expect(component.tipoOrdenLabel(ajena)).toBe('Carga directa');

    component.onOrdenFocus();
    expect(component.ordenSugerencias).toEqual([propia]);
  });


  it('muestra los campos del cliente nuevo y lo crea al guardar el presupuesto', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.clienteBusqueda = 'Ana Torres';

    component.marcarCrearCliente();

    expect(component.crearClienteNuevo).toBeTrue();
    expect(component.f['nombre'].value).toBe('Ana Torres');
    expect(component.f['apellido'].value).toBe('');

    component.form.patchValue({
      email: 'ana@example.com',
      telefono: '3512222222',
      detalleGeneral: 'Presupuesto con cliente nuevo'
    });
    await component.guardar();

    const clientes = JSON.parse(localStorage.getItem('st_clientes-y-empresas') || '[]');
    expect(clientes.length).toBe(1);
    expect(clientes[0].nombre).toBe('Ana Torres');
    expect(clientes[0].telefono).toBe('3512222222');
    expect(spy.calls.mostRecent().args[0].clienteId).toBe(clientes[0].id);
    expect(spy.calls.mostRecent().args[0].email).toBe('ana@example.com');
  });

  it('ofrece vincular un cliente registrado o asociar una orden de trabajo', () => {
    component.marcarCrearCliente();
    fixture.detectChanges();

    const botones = Array.from(
      fixture.nativeElement.querySelectorAll('.pf-nuevo-cliente__acciones button')
    ) as HTMLButtonElement[];
    expect(botones.map(b => b.textContent.replace(/\s+/g, ' ').trim())).toEqual([
      'arrow_back Vincular por cliente registrado',
      'link Vincular por orden de trabajo'
    ]);

    component.usarClienteDeOrden();
    expect(component.crearClienteNuevo).toBeFalse();

    component.marcarCrearCliente();
    component.elegirClienteExistente();
    expect(component.crearClienteNuevo).toBeFalse();
  });

  it('vincula cliente de la lista y permite volver a asociar una orden de trabajo', () => {
    const cliente = {
      id: 1,
      nombre: 'Ana Torres',
      telefono: '3511111111',
      domicilio: 'Calle 1'
    };
    component.clientes = [cliente as any];
    component.onClienteBusqueda({ target: { value: 'Ana' } } as unknown as Event);

    expect(component.clienteSugerencias).toEqual([cliente as any]);
    component.seleccionarCliente(cliente as any);

    expect(component.f['clienteId'].value).toBe(1);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    expect(component.clienteActual).toBe(cliente as any);

    const orden: WorkOrder = {
      id: 12,
      nro: 27,
      estado: 'Presupuestada',
      fecha: '25/11/2026',
      nombre: 'Ana Torres',
      telefono: '3511111111',
      tipoEquipo: 'Notebook',
      marca: 'Lenovo',
      falla: 'No enciende',
      descripcionPresupuesto: 'Revisión de placa',
      sinCostoPresupuesto: false,
      costoEstimado: 80000,
      diasPresupuesto: 15
    };
    component.ordenes = [orden];
    component.usarClienteDeOrden();
    component.onOrdenBusqueda({ target: { value: '27' } } as unknown as Event);
    component.seleccionarOrden(orden);

    expect(component.f['ordenId'].value).toBe(12);
    expect(component.ordenVinculada).toBe(orden);
    expect(component.f['clienteId'].value).toBe(1);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    // La orden no traslada equipos, productos ni servicios al presupuesto.
    expect(component.f['detalleGeneral'].value).toBe('');
  });

  it('guarda y abre el enlace de WhatsApp al compartir el presupuesto', async () => {
    const abrir = spyOn(window, 'open');
    const eventos = spyOn(TestBed.inject(PresupuestosService), 'registrarEvento');
    component.form.patchValue({
      nombre: 'Ana', apellido: 'Torres', telefono: '3511111111', detalleGeneral: 'Reparación'
    });

    await component.guardar(false, true);

    expect(abrir).toHaveBeenCalled();
    expect(abrir.calls.mostRecent().args[0]).toContain('wa.me');
    expect(eventos).toHaveBeenCalledWith(jasmine.any(Number), 'Enviado por WhatsApp');
  });

  it('genera una orden de reparación al guardar el presupuesto como aceptado', async () => {
    const ordenes = TestBed.inject(WorkOrderService);
    const presupuestos = TestBed.inject(PresupuestosService);
    component.form.patchValue({
      nombre: 'Ana',
      apellido: 'Torres',
      telefono: '3511111111',
      detalleGeneral: 'Cambio de pantalla',
      estado: 'Aceptado'
    });

    await component.guardar();

    expect(ordenes.getAll().length).toBe(1);
    expect(ordenes.getAll()[0].estado).toBe('En Reparación Interna');
    expect(ordenes.getAll()[0].nombre).toBe('Ana Torres');
    expect(presupuestos.getAll()[0].ordenReparacionId).toBe(ordenes.getAll()[0].id);
  });

  it('desglosa los componentes de una PC y calcula el precio de la línea', async () => {
    component.abrirItemForm('Equipo');
    component.itemForm.patchValue({ equipo: 'PC de escritorio', marca: 'Armada', modelo: 'Gamer' });

    component.abrirComponenteForm('nuevo');
    component.componenteForm.patchValue({ nombre: 'Procesador', detalle: 'Core i5' });
    component.componentePrecioTexto = '400.000';
    component.agregarComponente();

    component.abrirComponenteForm('nuevo');
    component.componenteForm.patchValue({ nombre: 'Memoria RAM', detalle: '16 GB' });
    component.componentePrecioTexto = '80.000';
    component.agregarComponente();

    expect(component.itemForm.get('precio')?.value).toBe(480000);

    await component.agregarItem();

    const item = component.items.at(0).getRawValue();
    expect(item.componentes.length).toBe(2);
    expect(item.componentes[0].nombre).toBe('Procesador');
    expect(item.precio).toBe(480000);
    expect(component.subtotalItems).toBe(480000);
  });

  it('permite agregar componentes a una línea ya cargada', async () => {
    component.abrirItemForm('Producto / servicio');
    component.itemForm.patchValue({ nombre: 'Ensamble de PC' });
    component.itemPrecioTexto = '0';
    await component.agregarItem();

    component.abrirComponenteForm(0);
    component.componenteForm.patchValue({ nombre: 'Fuente', detalle: '650 W' });
    component.componentePrecioTexto = '90.000';
    component.agregarComponente();

    expect(component.componentesDeItem(0).length).toBe(1);
    expect(component.items.at(0).get('precio')?.value).toBe(90000);
  });

  it('al seleccionar un cliente registrado carga solo sus datos personales', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana@example.com',
      telefono: '3519999999',
      domicilio: 'Calle 12',
      activo: true
    });
    component.form.patchValue({
      detalleGeneral: 'Reparación de pantalla',
      costo: 9999,
      dias: 45,
      politica: 'noCobrar'
    });

    component.abrirListadoClientes();
    expect(component.listadoClientesAbierto).toBeTrue();
    expect(component.clientesRegistrados.map(c => c.id)).toContain(cliente.id);
    component.elegirClienteRegistrado(cliente);

    expect(component.f['clienteId'].value).toBe(cliente.id);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    expect(component.f['email'].value).toBe('ana@example.com');
    expect(component.f['telefono'].value).toBe('3519999999');
    expect(component.f['domicilio'].value).toBe('Calle 12');
    expect(component.f['detalleGeneral'].value).toBe('Reparación de pantalla');
    expect(component.f['costo'].value).toBe(9999);
    expect(component.f['dias'].value).toBe(45);
    expect(component.f['politica'].value).toBe('noCobrar');
  });

  it('encuentra clientes por número en el buscador', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana@example.com',
      telefono: '3519999999',
      activo: true
    });

    component.onClienteBusqueda({ target: { value: `Cliente #${cliente.id}` } } as unknown as Event);

    expect(component.clienteSugerencias.map(c => c.id)).toContain(cliente.id);
  });

  it('genera el presupuesto vinculando un cliente por su número', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana@example.com',
      telefono: '3519999999',
      domicilio: 'Calle 12',
      activo: true
    });

    component.clienteBusqueda = `#${cliente.id}`;
    component.buscarCliente();

    expect(component.mensajeError).toBeFalse();
    expect(component.mensaje).toContain(`Cliente #${cliente.id}`);
    expect(component.f['clienteId'].value).toBe(cliente.id);
    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Torres');
    expect(component.f['email'].value).toBe('ana@example.com');
    expect(component.f['telefono'].value).toBe('3519999999');
  });

  it('avisa cuando el número de cliente no existe', () => {
    component.clienteBusqueda = '999999';
    component.buscarCliente();

    expect(component.mensajeError).toBeTrue();
    expect(component.mensaje).toContain('999999');
    expect(component.f['clienteId'].value).toBeNull();
  });

  it('el buscador único encuentra al cliente por teléfono y por email', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana.unica@example.com',
      telefono: '351-555-5555',
      activo: true
    });

    component.onClienteBusqueda({ target: { value: '3515555555' } } as unknown as Event);
    expect(component.clienteSugerencias.map(c => c.id)).toContain(cliente.id);

    component.onClienteBusqueda({ target: { value: 'ana.unica@example.com' } } as unknown as Event);
    expect(component.clienteSugerencias.map(c => c.id)).toContain(cliente.id);
  });

  it('vincula un cliente buscándolo por email con el botón verde', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana.buscar@example.com',
      telefono: '3514444444',
      activo: true
    });

    component.clienteBusqueda = cliente.email;
    component.buscarCliente();

    expect(component.f['clienteId'].value).toBe(cliente.id);
    expect(component.mensajeError).toBeFalse();
  });

  it('deja un único botón verde junto al buscador para seleccionar clientes registrados', () => {
    fixture.detectChanges();
    const fila = fixture.nativeElement.querySelector('.pf-cliente-search__row') as HTMLElement;
    expect(fila).toBeTruthy();
    const botones = Array.from(fila.querySelectorAll('button')) as HTMLButtonElement[];
    expect(botones.length).toBe(1);
    expect(botones[0].classList.contains('pf-btn-vincular-registrado')).toBeTrue();
    expect(botones[0].textContent).toContain('Seleccionar de clientes registrados');
    expect(fixture.nativeElement.querySelector('.pf-cliente-acciones')).toBeNull();
    expect(fixture.nativeElement.querySelector('.pf-btn-cliente-inline')).toBeTruthy();
  });

  it('permite generar un nuevo cliente desde el listado de registrados', async () => {
    const clientes = TestBed.inject(ClientesYEmpresasService);
    fixture.detectChanges();
    component.abrirListadoClientes();
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('.pf-btn-cliente-nuevo') as HTMLButtonElement;
    expect(boton).toBeTruthy();
    expect(boton.textContent).toContain('Generar un nuevo cliente');
    boton.click();
    expect(component.crearClienteNuevo).toBeTrue();

    component.elegirClienteExistente();
    const cliente = await clientes.create({
      nombre: 'Ana Torres',
      email: 'ana.unica2@example.com',
      telefono: '3517777777',
      activo: true
    });
    component.clienteBusqueda = cliente.email;
    component.buscarCliente();

    expect(component.f['clienteId'].value).toBe(cliente.id);
    expect(component.crearClienteNuevo).toBeFalse();
  });

  it('permite detallar todos los componentes del equipo en una venta', async () => {
    component.form.patchValue({
      nombre: 'Ana',
      telefono: '3510000000',
      tipo: 'Venta de equipo nuevo',
      detalleGeneral: 'Notebook nueva'
    });
    marcarTipo('Venta de equipo nuevo');
    expect(component.esVentaEquipo).toBeTrue();

    component.abrirItemForm('Equipo');
    component.itemForm.patchValue({
      equipo: 'Notebook',
      marca: 'Lenovo',
      modelo: 'ThinkPad E14',
      descripcion: '16 GB RAM, 512 GB SSD'
    });
    component.itemPrecioTexto = '1500000';
    component.abrirComponenteForm('nuevo');
    component.componenteForm.patchValue({ nombre: 'Memoria RAM', detalle: '16 GB DDR5' });
    component.componentePrecioTexto = '120000';
    component.agregarComponente();
    await component.agregarItem();

    const item = component.items.at(0).getRawValue();
    expect(item.tipo).toBe('Equipo');
    expect(item.descripcion).toContain('16 GB RAM, 512 GB SSD');
    expect(item.componentes.length).toBe(1);
    expect(item.componentes[0].nombre).toBe('Memoria RAM');
  });

  it('permite presupuestar otro concepto con sus detalles', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      telefono: '3510000000',
      tipo: 'Otro',
      detalleGeneral: 'Servicio realizado',
      detalleOtro: 'Capacitación al personal'
    });
    marcarTipo('Otro');

    component.abrirItemForm('Otro');
    component.itemForm.patchValue({
      nombre: 'Capacitación',
      descripcion: '4 horas de capacitación en el sistema'
    });
    component.itemPrecioTexto = '50000';
    await component.agregarItem();

    expect(component.items.at(0).getRawValue().tipo).toBe('Otro');
    expect(component.items.at(0).getRawValue().descripcion).toContain('capacitación');

    await component.guardar();

    expect(spy).toHaveBeenCalled();
    expect(spy.calls.mostRecent().args[0].tipo).toBe('Otro');
    expect(spy.calls.mostRecent().args[0].detalleOtro).toBe('Capacitación al personal');
  });

  it('exige el detalle cuando el tipo de presupuesto es Otro', async () => {
    component.form.patchValue({
      nombre: 'Ana',
      detalleGeneral: 'Servicio',
      tipo: 'Otro',
      detalleOtro: ''
    });
    marcarTipo('Otro');

    await component.guardar();

    expect(component.mensajeError).toBeTrue();
    expect(component.mensaje).toContain('detalle del concepto');
  });

  it('ofrece el estado Presupuesto a confirmar en la barra de estados', () => {
    expect(component.estadosPresupuesto).toContain('Presupuesto a confirmar');

    component.cambiarEstado('Presupuesto a confirmar');

    expect(component.f['estado'].value).toBe('Presupuesto a confirmar');
  });

  it('despliega los componentes generales apenas se tilda Venta de equipo nuevo', () => {
    marcarTipo('Venta de equipo nuevo');
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('.pf-componentes-pc') as HTMLElement;
    expect(panel).toBeTruthy();
    expect(component.componentesEquipo.length).toBe(component.componentesPc.length);
    expect(panel.textContent).toContain('Detalles generales del equipo a presupuestar (Presupuesto general)');

    const filas = panel.querySelectorAll('.pf-componentes-pc__fila');
    const boton = panel.querySelector('.pf-btn-agregar-componente') as HTMLButtonElement;
    expect(boton).toBeTruthy();
    expect(filas[filas.length - 1].compareDocumentPosition(boton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('guarda el desglose general de la PC en la venta de equipo nuevo', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      telefono: '3510000000',
      tipo: 'Venta de equipo nuevo',
      detalleGeneral: 'PC de escritorio'
    });
    marcarTipo('Venta de equipo nuevo');
    component.componentesEquipo.at(0).patchValue({
      detalle: 'Intel Core i5-12400',
      precio: 350000
    });

    await component.guardar();

    const guardado = spy.calls.mostRecent().args[0];
    expect(guardado.presupuestoGeneral).toBeFalse();
    expect(guardado.items?.[0].tipo).toBe('Equipo');
    expect(guardado.items?.[0].nombre).toBe('PC / equipo nuevo');
    expect(guardado.items?.[0].precio).toBe(350000);
    expect(guardado.items?.[0].componentes?.[0].nombre).toBe('Procesador (CPU)');
    expect(guardado.items?.[0].componentes?.[0].detalle).toBe('Intel Core i5-12400');
  });

  it('abre el detalle general de la reparación con un botón y lo guarda', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      telefono: '3510000000',
      tipo: 'Reparación',
      detalleGeneral: 'Reparación de notebook'
    });
    marcarTipo('Reparación');

    expect(component.permiteDetalleGeneral).toBeTrue();
    expect(component.etiquetaDetalleGeneral).toBe('Detalle/Concepto:');
    fixture.detectChanges();
    const boton = fixture.nativeElement.querySelector('.pf-btn-detalle-general') as HTMLButtonElement;
    expect(boton.textContent).toContain('Agregar descripción');

    component.toggleDetalleGeneral();
    fixture.detectChanges();

    const campo = fixture.nativeElement.querySelector('#pf-detalle-general') as HTMLTextAreaElement;
    expect(campo).toBeTruthy();
    component.f['detalleGeneral'].setValue('Se revisó placa y se reemplazó pantalla; entregada en condiciones.');
    await component.guardar();

    expect(spy.calls.mostRecent().args[0].detalleGeneral)
      .toBe('Se revisó placa y se reemplazó pantalla; entregada en condiciones.');
  });

  it('usa un único precio en el formulario y no repite el rótulo', async () => {
    const service = TestBed.inject(PresupuestosService);
    const spy = spyOn(service, 'save').and.callThrough();
    component.form.patchValue({
      nombre: 'Ana',
      telefono: '3510000000',
      tipo: 'Reparación',
      detalleGeneral: 'Reparación de notebook',
      costo: 25000
    });
    marcarTipo('Reparación');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('label[for="pf-valor-presupuestar"]')).toBeNull();
    const etiqueta = fixture.nativeElement.querySelector('label[for="pf-costo"]') as HTMLLabelElement;
    expect(etiqueta.textContent.trim()).toBe('(VALOR DEL PRESUPUESTO):');
    expect(fixture.nativeElement.querySelector('.pf-hint--fijo')?.textContent).toContain(
      'EN CASO DE ACEPTAR EL DIAGNÓSTICO DE SU EQUIPO A REPARAR NO ABONARÁ EL VALOR DE DICHO PRESUPUESTO - SOLO EL COSTO DE SU REPARACIÓN'
    );

    await component.guardar();
    const guardado = spy.calls.mostRecent().args[0];
    // El precio escrito se ignora: siempre se aplica el configurado.
    expect(guardado.costo).toBe(2500.5);
    expect(guardado.valorPresupuestar).toBe(2500.5);
  });

  it('muestra el check y el almanaque para la fecha estimada de entrega solo cuando se habilita', () => {
    fixture.detectChanges();
    const check = fixture.nativeElement.querySelector(
      'input[formcontrolname="fechaEntregaHabilitada"]'
    ) as HTMLInputElement;

    expect(check).toBeTruthy();
    expect(check.parentElement?.textContent?.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('app-fecha-entrega-picker:not(.pf-picker-preview)')).toBeNull();

    check.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-fecha-entrega-picker:not(.pf-picker-preview)')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#pf-fecha-entrega')).toBeTruthy();

    component.setFechaEntrega('2030-06-15');
    expect(component.f['fechaEntrega'].value).toBe('2030-06-15');

    check.click();
    fixture.detectChanges();
    expect(component.f['fechaEntrega'].value).toBe('');
    expect(fixture.nativeElement.querySelector('app-fecha-entrega-picker:not(.pf-picker-preview)')).toBeNull();
  });

  it('unifica los checks de tipo en Equipos, productos y servicios y habilita los botones según los checks', () => {
    fixture.detectChanges();
    const modulo = fixture.nativeElement.querySelector('.pf-items') as HTMLElement;
    expect(modulo).toBeTruthy();

    const titulo = modulo.querySelector('h3') as HTMLHeadingElement;
    expect(titulo.textContent.trim()).toBe('Equipos, productos y servicios');

    const tituloTipo = modulo.querySelector('.pf-items__titulo-tipo h4') as HTMLHeadingElement;
    expect(tituloTipo.textContent.trim()).toBe('Si quiero presupuestar');

    const checks = Array.from(modulo.querySelectorAll('.pf-check--tipo input')) as HTMLInputElement[];
    expect(checks.length).toBe(3);
    expect(checks.every(check => check.type === 'checkbox')).toBeTrue();
    const etiquetas = Array.from(modulo.querySelectorAll('.pf-check--tipo'))
      .map(elemento => (elemento as HTMLElement).textContent.trim());
    expect(etiquetas).toContain('Una reparación');
    expect(etiquetas).toContain('Una venta de equipo nuevo');
    expect(etiquetas).toContain('Otro / Presupuesto general');

    const botones = Array.from(modulo.querySelectorAll('.pf-items__botones button')) as HTMLButtonElement[];
    expect(botones.length).toBe(2);
    expect(modulo.textContent).not.toContain('Agregar otro');
    expect(botones[0].disabled).toBeFalse();
    expect(botones[1].disabled).toBeFalse();

    marcarTipo('Otro');
    fixture.detectChanges();
    expect(botones[0].disabled).toBeTrue();
    expect(botones[1].disabled).toBeTrue();
    expect(modulo.querySelector('#pf-detalle-otro')).toBeTruthy();
  });

  it('deja una sola opción activa y unifica Otro con Presupuesto general', () => {
    fixture.detectChanges();
    const modulo = fixture.nativeElement.querySelector('.pf-items') as HTMLElement;
    const opciones = Array.from(modulo.querySelectorAll('.pf-tipo-opcion')) as HTMLElement[];

    expect(opciones.length).toBe(3);
    expect(modulo.querySelector('.pf-opcion-general')).toBeNull();
    expect(modulo.querySelector('input[formcontrolname="presupuestoGeneral"]')).toBeNull();

    ['Una reparación', 'Una venta de equipo nuevo', 'Otro / Presupuesto general']
      .forEach((etiqueta, indice) => {
        const checkTipo = opciones[indice].querySelector('.pf-check--tipo input') as HTMLInputElement;
        checkTipo.click();
        fixture.detectChanges();

        const activas = opciones.filter(opcion => opcion.classList.contains('pf-tipo-opcion--activa'));
        expect(activas.length).toBe(1);
        expect(activas[0].textContent).toContain(etiqueta);

        expect(opciones[indice].textContent).toContain('Fecha estimada');
        const checkFecha = opciones[indice].querySelector(
          'input[formcontrolname="fechaEntregaHabilitada"]'
        ) as HTMLInputElement;
        expect(checkFecha).toBeTruthy();
        expect(modulo.querySelectorAll('input[formcontrolname="fechaEntregaHabilitada"]').length).toBe(1);

        checkFecha.click();
        fixture.detectChanges();
        expect(opciones[indice].querySelector('app-fecha-entrega-picker:not(.pf-picker-preview)')).toBeTruthy();
        expect(modulo.querySelectorAll('app-fecha-entrega-picker').length).toBe(3);
        expect(modulo.querySelectorAll('app-fecha-entrega-picker.pf-picker-preview').length).toBe(2);

        checkFecha.click();
        fixture.detectChanges();
      });

    expect(component.f['tipoReparacion'].value).toBeFalse();
    expect(component.f['tipoVentaEquipo'].value).toBeFalse();
    expect(component.f['tipoOtro'].value).toBeTrue();
    expect(component.f['presupuestoGeneral'].value).toBeTrue();
    expect(component.f['tipo'].value).toBe('Otro');
    expect(modulo.querySelector('#pf-detalle-otro')).toBeTruthy();

    const checkOtro = opciones[2].querySelector('.pf-check--tipo input') as HTMLInputElement;
    checkOtro.click();
    fixture.detectChanges();

    expect(component.f['tipoOtro'].value).toBeFalse();
    expect(component.f['presupuestoGeneral'].value).toBeFalse();
    expect(component.f['tipo'].value).toBe('Reparación');
    expect(opciones[0].classList.contains('pf-tipo-opcion--activa')).toBeTrue();
  });

  it('mantiene la opción activa al tocar el check ya tildado', () => {
    fixture.detectChanges();
    const modulo = fixture.nativeElement.querySelector('.pf-items') as HTMLElement;
    const checkReparacion = modulo.querySelector('.pf-check--tipo input') as HTMLInputElement;

    checkReparacion.click();
    fixture.detectChanges();

    expect(component.f['tipoReparacion'].value).toBeTrue();
    expect(component.f['tipoVentaEquipo'].value).toBeFalse();
    expect(component.f['tipoOtro'].value).toBeFalse();
    expect(component.f['tipo'].value).toBe('Reparación');
    expect(modulo.querySelector('.pf-btn-detalle-general')).toBeTruthy();
  });

  it('muestra el estado del presupuesto en un desplegable al estilo prioridad', () => {
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.pf-estado-trigger') as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.querySelector('.pf-estado-panel')).toBeNull();

    trigger.click();
    fixture.detectChanges();

    expect(component.estadoDropdownOpen).toBeTrue();
    const opciones = Array.from(fixture.nativeElement.querySelectorAll('.pf-estado-option')) as HTMLButtonElement[];
    expect(opciones.length).toBe(4);
    expect(opciones[1].textContent).toContain('Presupuesto a confirmar');

    opciones[1].click();
    fixture.detectChanges();

    expect(component.f['estado'].value).toBe('Presupuesto a confirmar');
    expect(component.estadoDropdownOpen).toBeFalse();
    expect(fixture.nativeElement.querySelector('.pf-estado-panel')).toBeNull();
  });

  it('sincroniza Presupuesto general con la opción Otro al tildar y destildar', () => {
    component.onTipoCheckChange('Otro');
    fixture.detectChanges();

    expect(component.f['tipoOtro'].value).toBeTrue();
    expect(component.f['presupuestoGeneral'].value).toBeTrue();
    expect(component.f['tipo'].value).toBe('Otro');

    const check = fixture.nativeElement.querySelector(
      '.pf-tipo-opcion input[formcontrolname="tipoOtro"]'
    ) as HTMLInputElement;
    check.click();
    fixture.detectChanges();

    expect(component.f['tipoOtro'].value).toBeFalse();
    expect(component.f['presupuestoGeneral'].value).toBeFalse();
    expect(component.f['tipo'].value).toBe('Reparación');
  });
});
