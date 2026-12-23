import { dividirNombreCompleto, dividirNombreParaAlta, nombresDePila, unirNombreApellido } from './nombres.utils';

describe('nombres.utils', () => {
  it('separa el nombre del apellido compuesto', () => {
    expect(dividirNombreCompleto('Juan Pérez Gómez')).toEqual({
      nombre: 'Juan',
      apellido: 'Pérez Gómez'
    });
  });

  it('devuelve campos vacíos cuando no hay nombre', () => {
    expect(dividirNombreCompleto('   ')).toEqual({ nombre: '', apellido: '' });
  });

  it('conserva los dos nombres cuando el apellido está cargado aparte', () => {
    expect(nombresDePila('Juan Carlos Pérez', 'Pérez')).toBe('Juan Carlos');
    expect(nombresDePila('Ana Torres Ruiz', 'Torres Ruiz')).toBe('Ana');
    expect(nombresDePila('Juan Carlos', '')).toBe('Juan');
  });

  it('une nombre y apellido sin espacios sobrantes', () => {
    expect(unirNombreApellido('Juan', 'Pérez Gómez')).toBe('Juan Pérez Gómez');
    expect(unirNombreApellido('Juan', '')).toBe('Juan');
  });

  describe('dividirNombreParaAlta', () => {
    it('un solo nombre va al campo nombre', () => {
      expect(dividirNombreParaAlta('JUAN')).toEqual({ nombre: 'JUAN', apellido: '' });
    });

    it('nombre y apellido se reparten en sus campos', () => {
      expect(dividirNombreParaAlta('JUAN PEREZ')).toEqual({ nombre: 'JUAN', apellido: 'PEREZ' });
    });

    it('dos nombres y un apellido se reparten 2 y 1', () => {
      expect(dividirNombreParaAlta('JUAN CARLOS PEREZ')).toEqual({
        nombre: 'JUAN CARLOS', apellido: 'PEREZ'
      });
    });

    it('respeta la separación explícita con coma', () => {
      expect(dividirNombreParaAlta('JUAN PEREZ, GOMEZ RUIZ')).toEqual({
        nombre: 'JUAN PEREZ', apellido: 'GOMEZ RUIZ'
      });
    });

    it('dos nombres y dos apellidos se reparten 2 y 2', () => {
      expect(dividirNombreParaAlta('JUAN CARLOS PEREZ GOMEZ')).toEqual({
        nombre: 'JUAN CARLOS', apellido: 'PEREZ GOMEZ'
      });
    });

    it('devuelve campos vacíos si no hay texto', () => {
      expect(dividirNombreParaAlta('   ')).toEqual({ nombre: '', apellido: '' });
    });
  });
});
