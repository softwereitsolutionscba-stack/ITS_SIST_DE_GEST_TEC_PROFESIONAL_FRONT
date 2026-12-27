import { TestBed } from '@angular/core/testing';
import { NombreEmpresaService } from './nombre-empresa.service';

describe('NombreEmpresaService', () => {
  let service: NombreEmpresaService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(NombreEmpresaService);
  });

  afterEach(() => localStorage.clear());

  it('guarda y lee el nombre de la empresa contratante', async () => {
    expect(await service.guardar('  It Solutions  ')).toBe('It Solutions');
    expect(service.get()).toBe('It Solutions');
    expect(localStorage.getItem('st_nombre_empresa')).toBe('It Solutions');
  });

  it('rechaza un nombre vacío', async () => {
    await expectAsync(service.guardar('   ')).toBeRejectedWithError('Ingresá el nombre de la empresa.');
  });

  it('quita el nombre guardado', async () => {
    await service.guardar('It Solutions');
    await service.quitar();
    expect(service.get()).toBe('');
  });
});
