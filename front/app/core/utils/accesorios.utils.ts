/**
 * Separa los accesorios tipeados en un solo campo. Acepta comas, punto y coma,
 * saltos de línea, barras verticales y guiones con o sin espacios como
 * separadores. Los guiones internos de nombres como “USB-C” o “T-6” no cortan.
 */
export function separarAccesorios(texto?: string | null): string[] {
  const normalizado = String(texto ?? '')
    .replace(/[;|]+/g, '\n')
    .replace(/,/g, '\n')
    .replace(/\s+[-–—]\s+/g, '\n')
    .replace(/(?<=[a-záéíóúüñ]{2})[-–—](?=[a-záéíóúüñ]{2})/gi, '\n');

  return normalizado
    .split('\n')
    .map(item => item.replace(/^\s*[-•*]\s*/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}
