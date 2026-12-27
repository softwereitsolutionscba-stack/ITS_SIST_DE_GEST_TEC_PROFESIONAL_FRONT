import { TestBed } from '@angular/core/testing';
import { LogoEmpresa, LogoEmpresaService } from './logo-empresa.service';

const LOGO_PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('LogoEmpresaService', () => {
  let service: LogoEmpresaService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LogoEmpresaService);
  });

  afterEach(() => localStorage.clear());

  it('guarda y lee el logo de la empresa contratante', async () => {
    const logo = await service.guardar({
      dataUrl: LOGO_PNG,
      nombre: 'marca.png',
      tipo: 'image/png',
      actualizadoEn: '2026-11-29T10:00:00.000Z',
    });

    expect(logo.nombre).toBe('marca.png');
    expect(service.getDataUrl()).toBe(LOGO_PNG);
    expect(JSON.parse(localStorage.getItem('st_logo_empresa') ?? '{}').dataUrl).toBe(LOGO_PNG);
  });

  it('ignora un dato guardado que no es una imagen válida', () => {
    localStorage.setItem('st_logo_empresa', JSON.stringify({ dataUrl: 'javascript:alert(1)' }));
    expect(service.get()).toBeNull();
  });

  it('quita el logo guardado', async () => {
    await service.guardar({ dataUrl: LOGO_PNG, nombre: 'marca.png', tipo: 'image/png', actualizadoEn: '' });
    await service.quitar();
    expect(service.get()).toBeNull();
  });

  it('prepara un PNG y rechaza formatos no admitidos', async () => {
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'marca.png', { type: 'image/png' });
    const preparado: LogoEmpresa = await service.prepararArchivo(png);

    expect(preparado.nombre).toBe('marca.png');
    expect(preparado.dataUrl).toContain('data:image/png;base64,');

    const svg = new File(['<svg></svg>'], 'marca.svg', { type: 'image/svg+xml' });
    await expectAsync(service.prepararArchivo(svg))
      .toBeRejectedWithError('El logo debe ser una imagen PNG o JPG.');
  });
});
