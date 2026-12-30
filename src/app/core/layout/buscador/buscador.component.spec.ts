import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { ClientesYEmpresasService } from '../../../modules/clientes-y-empresas/clientes.service';
import { PermisoKey } from '../../../modules/usuarios/permisos.model';
import { WorkOrder, WorkOrderService } from '../../../modules/work-order/work-order.service';
import { AlmacenApi } from '../../datos/almacen-api.service';
import { AuthService } from '../../services/auth.service';
import { BuscadorComponent } from './buscador.component';

describe('BuscadorComponent', () => {
  let fixture: ComponentFixture<BuscadorComponent>;
  let component: BuscadorComponent;
  let permisos: PermisoKey[];
  let orden: WorkOrder;

  const titulos = () => component.grupos().flatMap(g => g.items.map(i => i.titulo));

  beforeEach(async () => {
    localStorage.clear();
    permisos = ['clientes-y-empresas', 'ordenes', 'presupuestos'];
    TestBed.configureTestingModule({
      imports: [BuscadorComponent],
      providers: [
        provideRouter([]),
        { provide: AlmacenApi, useValue: { asegurarDatos: async () => undefined } },
        { provide: AuthService, useValue: { tienePermiso: (p: PermisoKey) => permisos.includes(p) } }
      ]
    });
    await TestBed.inject(ClientesYEmpresasService).create({ nombre: 'José Pérez', email: '', telefono: '351-555-1234', activo: true });
    orden = await TestBed.inject(WorkOrderService).save({
      estado: 'Ingresada', fecha: '05/12/2026', nombre: 'José Pérez', telefono: '3515551234', tipoEquipo: 'Notebook', marca: 'Acer', falla: 'x'
    });
    fixture = TestBed.createComponent(BuscadorComponent);
    component = fixture.componentInstance;
    await component.abrir();
  });

  afterEach(() => localStorage.clear());

  it('encuentra por nombre sin importar tildes ni mayúsculas', () => {
    component.escribir('JOSE PEREZ');
    expect(titulos()).toEqual(['José Pérez', `Orden #${orden.nro} · José Pérez`]);
  });

  it('encuentra por teléfono con o sin guiones y por número de orden', () => {
    component.escribir('351 5551');
    expect(titulos().length).toBe(2);
    component.escribir(`#${orden.nro}`);
    expect(titulos()).toEqual([`Orden #${orden.nro} · José Pérez`]);
  });

  it('la lupa del celular no pierde el toque y lleva al campo', () => {
    fixture.detectChanges();
    const lupa = fixture.nativeElement.querySelector('.lupa') as HTMLButtonElement;
    const apretar = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    lupa.dispatchEvent(apretar);
    expect(apretar.defaultPrevented).toBeTrue();
    lupa.click();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('input'));
  });

  it('no muestra lo que el usuario no tiene permitido', async () => {
    permisos = ['ordenes'];
    await component.abrir();
    component.escribir('jose');
    expect(titulos()).toEqual([`Orden #${orden.nro} · José Pérez`]);
  });

  it('abre el resultado elegido con Enter', () => {
    const navegar = spyOn(TestBed.inject(Router), 'navigate');
    component.escribir(String(orden.nro));
    component.onTecla(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(navegar).toHaveBeenCalledWith(['/ordenes', orden.id, 'editar'], { queryParams: undefined });
  });

  it('al volver a escribir encuentra lo cargado después de la primera búsqueda', async () => {
    component.cerrar();
    await TestBed.inject(ClientesYEmpresasService).create({ nombre: 'Marta Gómez', email: '', telefono: '', activo: true });
    component.escribir('marta');
    expect(titulos()).toEqual(['Marta Gómez']);
  });

  it('avisa cuando no hay resultados', () => {
    component.escribir('zzz');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No encontramos nada');
  });
});
