import { CommonModule } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { PERMISOS } from '../permisos.model';
import { UsuariosListComponent } from './usuarios-list.component';
import { FechaPipe } from '../../../core/utils/fecha.pipe';

describe('UsuariosListComponent - roles y permisos', () => {
  let component: UsuariosListComponent;
  let fixture: ComponentFixture<UsuariosListComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [UsuariosListComponent],
      imports: [FechaPipe, CommonModule, FormsModule, ReactiveFormsModule, RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(UsuariosListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('carga los permisos sugeridos y muestra la descripción al cambiar el rol', () => {
    component.openNew();
    component.f['rol'].setValue('Técnico Externo');
    component.onRolChange();

    expect(component.descripcionRol).toContain('órdenes');
    expect([...component.permisosSeleccionados]).toEqual(['ordenes', 'avisosReportes']);
    expect(component.resumenPermisos).toBe(`2 de ${PERMISOS.length} módulos habilitados`);
  });

  it('permite habilitar y quitar módulos manualmente', () => {
    component.openNew();
    component.f['rol'].setValue('Recepcionista');
    component.onRolChange();

    component.togglePermiso('configuracion', true);
    component.togglePermiso('clientes-y-empresas', false);

    expect(component.tienePermisoSeleccionado('configuracion')).toBeTrue();
    expect(component.tienePermisoSeleccionado('clientes-y-empresas')).toBeFalse();
  });

  it('el administrador conserva todos los permisos', () => {
    component.openNew();
    component.f['rol'].setValue('Administrador');
    component.onRolChange();

    expect(component.rolEsAdmin).toBeTrue();
    component.togglePermiso('ordenes', false);
    expect(component.tienePermisoSeleccionado('ordenes')).toBeTrue();
  });

  it('guarda los permisos elegidos con el usuario', async () => {
    component.openNew();
    component.f['nombre'].setValue('Ana');
    component.f['apellido'].setValue('Torres');
    component.f['nombreUsuario'].setValue('ana');
    component.f['password'].setValue('clave-1234');
    component.f['rol'].setValue('Técnico Interno');
    component.onRolChange();
    component.togglePermiso('clientes-y-empresas', true);

    await component.saveUsuario();

    const creado = component.usuarios.find(u => u.nombreUsuario === 'ana');
    expect(creado?.nombre).toBe('Ana Torres');
    expect(creado?.permisos).toContain('ordenes');
    expect(creado?.permisos).toContain('clientes-y-empresas');
  });

  it('muestra Guardar a la izquierda y Cerrar a la derecha', () => {
    component.openNew();
    fixture.detectChanges();

    const botones = Array.from(fixture.nativeElement.querySelectorAll('.dialog-footer button') as NodeListOf<HTMLButtonElement>)
      .map(boton => boton.textContent.replace(/\s+/g, ' ').trim());
    expect(botones[0]).toContain('Guardar');
    expect(botones[1]).toBe('Cerrar');
  });

  it('muestra nombre y apellido en dos campos al crear un usuario', () => {
    component.openNew();
    fixture.detectChanges();

    const etiquetas = Array.from(fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>)
      .map(etiqueta => etiqueta.textContent.trim());
    expect(etiquetas).toContain('Nombre *');
    expect(etiquetas).toContain('Apellido *');
    expect(etiquetas).not.toContain('Nombre completo *');
    expect(fixture.nativeElement.querySelector('input[formcontrolname="apellido"]')).not.toBeNull();
  });

  it('separa el nombre guardado al editar un usuario', () => {
    const usuario = component.usuarios[0];
    usuario.nombre = 'Ana Clara Torres Ruiz';

    component.editUsuario(usuario);

    expect(component.f['nombre'].value).toBe('Ana');
    expect(component.f['apellido'].value).toBe('Clara Torres Ruiz');
  });

  it('el panel de permisos se abre y se cierra hacia abajo', () => {
    component.openNew();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.permisos-panel')).not.toBeNull();

    component.togglePermisos();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.permisos-panel')).toBeNull();
  });
});
