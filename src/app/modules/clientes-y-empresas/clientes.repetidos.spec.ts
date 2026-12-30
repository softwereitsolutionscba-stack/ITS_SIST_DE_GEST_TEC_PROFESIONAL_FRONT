import { TestBed } from '@angular/core/testing';

import { Almacen } from '../../core/datos/almacen';
import { ClientesYEmpresasService } from './clientes.service';

describe('Clientes repetidos', () => {
  let servicio: ClientesYEmpresasService;

  beforeEach(async () => {
    localStorage.clear();
    servicio = TestBed.inject(ClientesYEmpresasService);
    await servicio.create({ nombre: 'Juan Pérez', dni: '30.111.222', telefono: '0351 15-5550101' });
  });
  afterEach(() => localStorage.clear());

  it('reconoce el DNI con o sin puntos', () => {
    expect(servicio.buscarRepetido({ dni: '30111222' })).toEqual(jasmine.objectContaining({ por: 'DNI' }));
    expect(servicio.buscarRepetido({ dni: '30111223' })).toBeNull();
  });

  it('reconoce el teléfono escrito de otra manera', () => {
    for (const telefono of ['3515550101', '+54 9 351 555-0101', '03515550101']) {
      expect(servicio.buscarRepetido({ telefono })?.cliente.nombre).withContext(telefono).toBe('Juan Pérez');
    }
    expect(servicio.buscarRepetido({ telefono: '3515550102' })).toBeNull();
    expect(servicio.buscarRepetido({ telefono: '' })).toBeNull();
  });

  it('busca el DNI también en las órdenes del cliente', async () => {
    const ana = await servicio.create({ nombre: 'Ana', telefono: '3510000000' });
    await TestBed.inject(Almacen).crear('ordenes', { clienteId: ana.id, dni: '28999888' });
    expect(servicio.buscarRepetido({ dni: '28.999.888' })?.cliente.nombre).toBe('Ana');
  });
});
