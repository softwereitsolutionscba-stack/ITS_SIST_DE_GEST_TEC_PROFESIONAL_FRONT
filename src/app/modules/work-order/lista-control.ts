/** Lo que se prueba al recibir el equipo. Lo que no está en la orden no se comprobó. */
export type RespuestaControl = 'si' | 'no';
export type ListaControl = Record<string, RespuestaControl>;

export const CONTROLES = [
  { clave: 'enciende', texto: 'Enciende' },
  { clave: 'pantalla', texto: 'Pantalla' },
  { clave: 'camara',   texto: 'Cámara' },
  { clave: 'audio',    texto: 'Audio' },
  { clave: 'carga',    texto: 'Carga' },
  { clave: 'botones',  texto: 'Botones' }
] as const;

/** Solo lo comprobado, listo para imprimir. */
export function controlesComprobados(lista?: ListaControl | null): { texto: string; respuesta: string }[] {
  return CONTROLES
    .filter(c => lista?.[c.clave])
    .map(c => ({ texto: c.texto, respuesta: lista![c.clave] === 'si' ? 'SÍ' : 'NO' }));
}
