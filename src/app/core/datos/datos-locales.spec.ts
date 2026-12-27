import { marcarImportado, resumenLocal, reunirDatosLocales } from './datos-locales';

describe('Datos guardados en el navegador', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  const guardar = (clave: string, valor: unknown) => localStorage.setItem(clave, JSON.stringify(valor));

  it('reúne los datos y actualiza los nombres de estado viejos', () => {
    guardar('work_orders', [{ id: 1, nro: 1, estado: 'Lista', historial: [{ de: 'En Reparación', a: 'Lista' }] }]);
    guardar('st_catalogo_equipos', { celular: { marcas: ['Samsung'], modelosPorMarca: { samsung: ['A56'] } } });
    guardar('st_firma_digital', { ana: { nombre: 'Ana', dataUrl: 'x' } });
    guardar('st_horas_desarrollo', [{ id: 'historico-2026-11-28' }, { id: 'h-1' }]);
    localStorage.setItem('st_nombre_empresa', 'Mi Taller');

    const datos = reunirDatosLocales() as any;

    expect(datos.ordenes[0].estado).toBe('Lista para entregar');
    expect(datos.ordenes[0].historial[0].de).toBe('En Reparación Interna');
    expect(datos.catalogo).toContain({ tipo: 'celular', marca: 'Samsung', modelo: 'A56' });
    expect(datos.firmas).toEqual([{ nombre: 'Ana', dataUrl: 'x', nombreUsuario: 'ana' }]);
    expect(datos.horas).toEqual([{ id: 'h-1' }]);
    expect(datos.configuracion['nombre-empresa']).toBe('Mi Taller');
  });

  it('deja de ofrecer la importación una vez hecha, sin borrar los datos', () => {
    guardar('st_clientes-y-empresas', [{ id: 1 }]);
    expect(resumenLocal()).toEqual([{ nombre: 'clientes', cantidad: 1 }]);

    marcarImportado();

    expect(resumenLocal()).toEqual([]);
    expect(localStorage.getItem('st_clientes-y-empresas')).not.toBeNull();
  });

  it('avisa si los datos están dañados en lugar de importarlos a medias', () => {
    localStorage.setItem('work_orders', '[{');
    expect(resumenLocal()[0].nombre).toContain('dañados');
    expect(() => reunirDatosLocales()).toThrowError(/work_orders/);
  });
});
