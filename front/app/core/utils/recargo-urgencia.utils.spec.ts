import { calcularRecargoUrgencia } from './recargo-urgencia.utils';

describe('calcularRecargoUrgencia', () => {
  it('mantiene el precio habitual sin recargo cuando Urgente está desactivado', () => {
    expect(calcularRecargoUrgencia(1000, false, 'porcentaje', 25)).toEqual({
      urgente: false,
      precioBase: 1000,
      tipoRecargoUrgencia: 'porcentaje',
      valorRecargoUrgencia: 25,
      recargoUrgencia: 0,
      totalFinal: 1000
    });
  });

  it('calcula un porcentaje adicional sobre el precio base', () => {
    const resultado = calcularRecargoUrgencia(1000, true, 'porcentaje', 10);
    expect(resultado.recargoUrgencia).toBe(100);
    expect(resultado.totalFinal).toBe(1100);
  });

  it('calcula un importe fijo adicional', () => {
    const resultado = calcularRecargoUrgencia(1000, true, 'importeFijo', 2500);
    expect(resultado.recargoUrgencia).toBe(2500);
    expect(resultado.totalFinal).toBe(3500);
  });
});
