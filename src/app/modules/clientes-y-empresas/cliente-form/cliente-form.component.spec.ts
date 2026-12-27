import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';

import { Cliente } from '../cliente.model';
import { ClientesYEmpresasService } from '../clientes.service';
import { ClienteFormComponent } from './cliente-form.component';

describe('ClienteFormComponent', () => {
  let component: ClienteFormComponent;
  let fixture: ComponentFixture<ClienteFormComponent>;

  beforeEach(async () => {
    localStorage.removeItem('st_clientes-y-empresas');
    await TestBed.configureTestingModule({
      declarations: [ClienteFormComponent],
      imports: [ReactiveFormsModule],
      providers: [ClientesYEmpresasService]
    }).compileComponents();

    fixture = TestBed.createComponent(ClienteFormComponent);
    component = fixture.componentInstance;
  });

  it('reparte nombres y apellidos en sus casillas al crear un cliente', async () => {
    component.nombreInicial = 'Ana Torres Ruiz';
    component.ngOnInit();

    // Tres palabras: dos nombres en Nombre y un apellido en Apellido.
    expect(component.f['nombre'].value).toBe('Ana Torres');
    expect(component.f['apellido'].value).toBe('Ruiz');

    component.form.patchValue({
      telefono: '3512222222',
      activo: true,
      email: 'ana@test.com',
      domicilio: 'Calle Falsa 123'
    });
    const emitSpy = spyOn(component.saved, 'emit');
    await component.onSubmit();

    const guardado = emitSpy.calls.mostRecent().args[0] as Cliente;
    expect(emitSpy).toHaveBeenCalled();
    expect(guardado.nombre).toBe('Ana Torres Ruiz');
    expect(guardado.nombres).toBe('Ana Torres');
    expect(guardado.apellido).toBe('Ruiz');
  });

  it('coloca dos nombres y dos apellidos en sus casillas correspondientes', () => {
    component.nombreInicial = 'Juan Carlos Perez Gomez';
    component.ngOnInit();

    expect(component.f['nombre'].value).toBe('Juan Carlos');
    expect(component.f['apellido'].value).toBe('Perez Gomez');
  });

  it('al editar respeta los nombres y el apellido guardados por separado', () => {
    component.cliente = {
      id: 1,
      nombre: 'Juan Carlos Pérez',
      nombres: 'Juan Carlos',
      apellido: 'Pérez',
      email: 'juan@test.com',
      telefono: '3512222222',
      activo: true,
      tipo: 'cliente'
    };
    component.ngOnInit();

    expect(component.f['nombre'].value).toBe('Juan Carlos');
    expect(component.f['apellido'].value).toBe('Pérez');
  });
});
