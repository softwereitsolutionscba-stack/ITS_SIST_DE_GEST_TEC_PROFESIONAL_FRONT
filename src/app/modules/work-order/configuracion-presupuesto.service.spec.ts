import { TestBed } from '@angular/core/testing';
import { ConfiguracionPresupuestoService } from './configuracion-presupuesto.service';

describe('ConfiguracionPresupuestoService', () => {
  const storageKey = 'st_config_presupuesto';
  let service: ConfiguracionPresupuestoService;

  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConfiguracionPresupuestoService);
  });

  afterEach(() => localStorage.removeItem(storageKey));

  it('usa presupuesto sin costo cuando todavía no se configuró un valor', () => {
    expect(service.get()).toEqual({
      dias: [7, 15, 30, 45, 60],
      diasPorDefecto: 30,
      costoPresupuesto: 0,
      costoMinimoReparacion: 0,
      costoMinimoPorEquipo: {},
      costoMinimoPresupuesto: 0,
      costoMinimoPorEquipoPresupuesto: {},
      valorPresupuestoPorEquipo: {},
      costoPresupuestoGeneral: 0,
      recargoUrgenciaTipo: 'porcentaje',
      recargoUrgenciaValor: 0,
      sinCostoPresupuesto: true,
      opcionCobrarCargaDirecta: false,
    });
  });

  it('guarda, ordena y quita duplicados', async () => {
    const config = await service.guardar([30, 7, 15, 30, 0], 15, 4999.5, false);

    expect(config).toEqual({
      dias: [7, 15, 30],
      diasPorDefecto: 15,
      costoPresupuesto: 4999.5,
      costoMinimoReparacion: 0,
      costoMinimoPorEquipo: {},
      costoMinimoPresupuesto: 0,
      costoMinimoPorEquipoPresupuesto: {},
      valorPresupuestoPorEquipo: {},
      costoPresupuestoGeneral: 0,
      recargoUrgenciaTipo: 'porcentaje',
      recargoUrgenciaValor: 0,
      sinCostoPresupuesto: false,
      opcionCobrarCargaDirecta: false,
    });
    expect(service.get()).toEqual(config);
  });

  it('usa el primer día disponible y fuerza sin costo si no hay valor', async () => {
    const config = await service.guardar([10, 20], 99, null, false);

    expect(config).toEqual({
      dias: [10, 20],
      diasPorDefecto: 10,
      costoPresupuesto: 0,
      costoMinimoReparacion: 0,
      costoMinimoPorEquipo: {},
      costoMinimoPresupuesto: 0,
      costoMinimoPorEquipoPresupuesto: {},
      valorPresupuestoPorEquipo: {},
      costoPresupuestoGeneral: 0,
      recargoUrgenciaTipo: 'porcentaje',
      recargoUrgenciaValor: 0,
      sinCostoPresupuesto: true,
      opcionCobrarCargaDirecta: false,
    });
  });

  it('conserva el valor configurado aunque la modalidad sea sin costo', async () => {
    const config = await service.guardar([30], 30, 1234, true);

    expect(config.costoPresupuesto).toBe(1234);
    expect(config.sinCostoPresupuesto).toBeTrue();
    expect(service.get().costoPresupuesto).toBe(1234);
  });

  it('interpreta coma decimal en el costo configurado', async () => {
    const config = await service.guardar([30], 30, 0, false);
    localStorage.setItem(storageKey, JSON.stringify({
      ...config,
      sinCostoPresupuesto: false,
      costoPresupuesto: '4.999,50'
    }));

    expect(service.get().costoPresupuesto).toBe(4999.5);
  });

  it('ignora configuraciones inválidas', () => {
    localStorage.setItem(storageKey, JSON.stringify({ dias: ['x', -2] }));

    expect(service.get().dias).toEqual([7, 15, 30, 45, 60]);
    expect(service.get().costoPresupuesto).toBe(0);
    expect(service.get().sinCostoPresupuesto).toBeTrue();
  });

  it('guarda y recupera el recargo por urgencia independiente', async () => {
    const config = await service.guardar(
      [30], 30, null, true, false,
      0, {}, 0, {}, {},
      'importeFijo', 2500.5
    );

    expect(config.recargoUrgenciaTipo).toBe('importeFijo');
    expect(config.recargoUrgenciaValor).toBe(2501);
    expect(service.get().recargoUrgenciaTipo).toBe('importeFijo');
    expect(service.get().recargoUrgenciaValor).toBe(2501);
  });

  it('guarda y recupera la opción de cobrar presupuesto en carga directa', async () => {
    const config = await service.guardar([30], 30, null, false, true);

    expect(config.opcionCobrarCargaDirecta).toBeTrue();
    expect(service.get().opcionCobrarCargaDirecta).toBeTrue();
  });
});
