import { diasEntre, formatearFechaDocumento, hoyISO } from './fechas.utils';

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
});
