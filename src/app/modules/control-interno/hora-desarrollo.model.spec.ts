import {
  ACTIVIDADES_DESARROLLO,
  RegistroHoraDesarrollo,
  duracionEntreHoras,
  esDuplicado,
  esFechaValida,
  filtrarRegistros,
  formatearCronometro,
  formatearDuracion,
  minutosRegistro,
  totalMinutos,
  totalizarPor,
  totalizarPorPeriodo,
  validarHoraDesarrollo,
  valorEstimado,
} from './hora-desarrollo.model';

function registro(cambios: Partial<RegistroHoraDesarrollo> = {}): RegistroHoraDesarrollo {
  return {
    id: '1',
    proyecto: 'Proyecto A',
    fecha: '2026-11-28',
    horaInicio: '09:00',
    horaFin: '11:00',
    modulo: 'Módulo 1',
    actividad: 'Desarrollo',
    descripcion: 'Trabajo realizado',
    horas: 2,
    minutos: 0,
    observaciones: '',
    estado: 'Finalizado',
    cargaHistorica: false,
    autorUid: '1',
    autorNombre: 'Admin',
    createdAt: '2026-11-28T12:00:00.000Z',
    updatedAt: '2026-11-28T12:00:00.000Z',
    cronometroInicioMs: null,
    cronometroAcumuladoMs: 0,
    cronometroPausado: false,
    ...cambios,
  };
}

describe('hora-desarrollo.model', () => {
  it('valida fechas reales y rechaza rangos horarios invertidos', () => {
    expect(esFechaValida('2026-11-28')).toBeTrue();
    expect(esFechaValida('2026-02-30')).toBeFalse();
    expect(duracionEntreHoras('09:00', '11:00')).toEqual({ horas: 2, minutos: 0 });
    expect(duracionEntreHoras('11:00', '09:00')).toBeNull();
    expect(duracionEntreHoras('09:00', '09:00')).toBeNull();
  });

  it('solo suma registros finalizados y formatea duraciones', () => {
    expect(minutosRegistro(registro())).toBe(120);
    expect(minutosRegistro(registro({ estado: 'En curso' }))).toBe(0);
    expect(formatearDuracion(2, 5)).toBe('2 h 05 min');
    expect(formatearCronometro(3661000)).toBe('01:01:01');
    expect(valorEstimado(120, 40000)).toBe(80000);
  });

  it('filtra y totaliza por proyecto, actividad y periodo', () => {
    const registros = [
      registro(),
      registro({ id: '2', proyecto: 'Proyecto B', actividad: 'Mantenimiento', horas: 1, fecha: '2026-12-02' }),
      registro({ id: '3', proyecto: 'Proyecto A', estado: 'En curso' }),
    ];

    expect(filtrarRegistros(registros, { proyecto: 'proyecto b' }).length).toBe(1);
    expect(filtrarRegistros(registros, { desde: '2026-12-01' }).length).toBe(1);
    expect(totalMinutos(registros)).toBe(180);
    expect(totalizarPor(registros, 'proyecto')).toEqual([
      { clave: 'Proyecto A', minutos: 120 },
      { clave: 'Proyecto B', minutos: 60 },
    ]);
    expect(totalizarPorPeriodo(registros, 'mes')).toEqual([
      { clave: '2026-11', minutos: 120 },
      { clave: '2026-12', minutos: 60 },
    ]);
  });

  it('valida los campos obligatorios y el catálogo de actividades', () => {
    expect(validarHoraDesarrollo(registro())).toBeNull();
    expect(validarHoraDesarrollo(registro({ proyecto: '' }))).toBe('Ingresá el proyecto.');
    expect(validarHoraDesarrollo(registro({ actividad: 'Otra' as any }))).toBe('Elegí una actividad del catálogo.');
    expect(validarHoraDesarrollo(registro({ minutos: 60 }))).toBe('Los minutos deben estar entre 0 y 59.');
    expect(ACTIVIDADES_DESARROLLO.length).toBe(7);
  });

  it('detecta duplicados por fecha, horario y trabajo realizado', () => {
    const original = registro();
    expect(esDuplicado([original], registro({ id: 'otro' }))).toBeTrue();
    expect(esDuplicado([original], registro({ id: 'otro', descripcion: 'Otro trabajo' }))).toBeFalse();
    expect(esDuplicado([original], original)).toBeFalse();
  });
});
