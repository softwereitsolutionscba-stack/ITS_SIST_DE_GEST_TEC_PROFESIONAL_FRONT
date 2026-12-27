import { FechaPipe } from './fecha.pipe';
import { diasEntre, formatearFechaDocumento, hoyISO, hoyTexto } from './fechas.utils';

describe('Utilidades de fecha para comprobantes', () => {
  it('formatea fechas ISO y es-AR a DD/MM/YYYY', () => {
    expect(formatearFechaDocumento('2026-11-29')).toBe('29/11/2026');
    expect(formatearFechaDocumento('29/11/2026')).toBe('29/11/2026');
    expect(formatearFechaDocumento('')).toBe('—');
  });

  it('calcula días corridos sin importar el formato', () => {
    expect(diasEntre('2026-10-30', '2026-11-29')).toBe(30);
    expect(diasEntre('30/10/2026', '29/11/2026')).toBe(30);
    expect(diasEntre('2026-11-29', '2026-10-30')).toBe(0);
  });

  it('devuelve la fecha de hoy en ISO', () => {
    expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('usa la fecha de Argentina aunque en el mundo ya sea el día siguiente', () => {
    jasmine.clock().install().mockDate(new Date('2026-12-26T02:30:00Z'));
    expect(hoyISO()).toBe('2026-12-25');
    expect(hoyTexto()).toBe('25/12/2026');
    jasmine.clock().uninstall();
  });

  it('muestra las fechas como día/mes/año', () => {
    const pipe = new FechaPipe();
    expect(pipe.transform('2026-12-05')).toBe('05/12/2026');
    expect(pipe.transform('5/12/2026')).toBe('05/12/2026');
    expect(pipe.transform('', 'Sin definir')).toBe('Sin definir');
  });
});
