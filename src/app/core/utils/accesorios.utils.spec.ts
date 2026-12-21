import { separarAccesorios } from './accesorios.utils';

describe('separarAccesorios', () => {
  it('separa por comas, punto y coma y saltos de línea', () => {
    expect(separarAccesorios('Cargador, funda; auriculares\nmouse')).toEqual([
      'Cargador', 'funda', 'auriculares', 'mouse'
    ]);
  });

  it('separa por guion, con o sin espacios', () => {
    expect(separarAccesorios('Cargador - Funda')).toEqual(['Cargador', 'Funda']);
    expect(separarAccesorios('Cargador-Funda')).toEqual(['Cargador', 'Funda']);
  });

  it('no corta guiones internos de una misma pieza', () => {
    expect(separarAccesorios('Cable USB-C, Fuente T-6')).toEqual(['Cable USB-C', 'Fuente T-6']);
  });

  it('quita viñetas y espacios sobrantes', () => {
    expect(separarAccesorios('- Cargador\n• funda\n* mouse')).toEqual(['Cargador', 'funda', 'mouse']);
  });

  it('devuelve una lista vacía sin texto', () => {
    expect(separarAccesorios('   ')).toEqual([]);
    expect(separarAccesorios(null)).toEqual([]);
  });
});
