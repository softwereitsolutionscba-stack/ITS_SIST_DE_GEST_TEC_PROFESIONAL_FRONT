/** Formatea importes en pesos argentinos: 4999 -> "4.999", 4999.5 -> "4.999,50". */
export function formatearImporte(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '';
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '';
  return numero.toLocaleString('es-AR', {
    minimumFractionDigits: Number.isInteger(numero) ? 0 : 2,
    maximumFractionDigits: 2
  });
}

/**
 * Formatea mientras se escribe: agrupa miles con punto y respeta la coma decimal.
 * Conserva el separador final para no interrumpir la escritura ("20." -> "20.").
 */
export function formatearImporteEnCurso(texto: string): string {
  const limpio = texto.replace(/[^\d.,]/g, '');
  if (!limpio) return '';

  const comaIndex = limpio.indexOf(',');
  const entero = comaIndex >= 0 ? limpio.slice(0, comaIndex) : limpio;
  const decimal = comaIndex >= 0
    ? limpio.slice(comaIndex + 1).replace(/\D/g, '').slice(0, 2)
    : '';
  const comaPendiente = comaIndex >= 0 && !/\d/.test(limpio.slice(comaIndex + 1));
  const agrupar = (valor: string) => valor.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  if (comaIndex >= 0) {
    return agrupar(entero) + (decimal ? ',' + decimal : (comaPendiente ? ',' : ''));
  }

  const partes = entero.split('.');
  const esDecimal = partes.length === 2 && partes[1].length > 0 && partes[1].length <= 2;
  if (esDecimal) return agrupar(partes[0]) + ',' + partes[1];

  return agrupar(entero) + (entero.endsWith('.') ? '.' : '');
}

/**
 * Interpreta el punto como separador de miles (4.999 = 4999) y la coma como
 * decimal (4999,50 = 4999.5). También acepta punto decimal de hasta 2 cifras
 * (4999.50 = 4999.5) para no perder importes escritos desde el teclado.
 */
export function normalizarImporte(texto: string): number | null {
  let limpio = texto.replace(/\s/g, '');
  if (limpio === '') return null;

  if (limpio.includes(',')) {
    limpio = limpio.replace(/\./g, '').replace(',', '.');
  } else {
    const partes = limpio.split('.');
    if (partes.length > 1) {
      const decimal = partes[partes.length - 1];
      const esDecimal = partes.length === 2 && decimal.length > 0 && decimal.length <= 2;
      if (!esDecimal) limpio = limpio.replace(/\./g, '');
    }
  }

  const numero = Number(limpio);
  return Number.isFinite(numero) ? numero : null;
}

/** Saldo a pagar sin diferencias de centavos y sin valores negativos. */
export function calcularSaldo(estimado: number | null | undefined, sena: number | null | undefined): number {
  const saldo = Math.round(((Number(estimado) || 0) - (Number(sena) || 0)) * 100) / 100;
  return Math.max(0, saldo);
}

/**
 * Importes de carga: solo enteros y sin el cero inicial.
 * El cero se muestra como campo vacío para poder escribir directamente.
 */
export function formatearImporteEntero(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '';
  const numero = Math.trunc(Number(valor));
  if (!Number.isFinite(numero) || numero === 0) return '';
  return numero.toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

/** Formatea mientras se escribe, agrupando miles y descartando decimales. */
export function formatearImporteEnCursoEntero(texto: string): string {
  // El campo ya puede contener el valor formateado ("1.500"). Al teclear el
  // siguiente dígito ("1.5001"), hay que conservar TODOS los dígitos para no
  // perder el número al pasar de miles. Descarta decimales sin confundirlos
  // con el punto de agrupación de miles.
  const sinDecimal = texto.split(',')[0].replace(/\.\d{1,2}$/, '');
  const entero = sinDecimal.replace(/\D/g, '');
  if (!entero) return '';

  const numero = Number(entero);
  if (!Number.isFinite(numero) || numero === 0) return '';
  return numero.toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

/** Convierte la carga a entero positivo; cero y vacío se dejan como null. */
export function normalizarImporteEntero(texto: string): number | null {
  const numero = Number(texto.replace(/\D/g, ''));
  return Number.isFinite(numero) && numero > 0 ? Math.trunc(numero) : null;
}
