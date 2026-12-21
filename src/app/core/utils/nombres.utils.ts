/** Separa el nombre del apellido conservando apellidos compuestos. */
export function dividirNombreCompleto(nombreCompleto?: string | null): { nombre: string; apellido: string } {
  const partes = String(nombreCompleto ?? '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return { nombre: '', apellido: '' };
  return { nombre: partes[0], apellido: partes.slice(1).join(' ') };
}

/**
 * Nombres de pila de una persona: si el apellido se cargó por separado se lo
 * quita del nombre completo, así “Juan Carlos Pérez” + “Pérez” devuelve
 * “Juan Carlos” (y no “Juan”).
 */
export function nombresDePila(nombreCompleto?: string | null, apellido?: string | null): string {
  const completo = String(nombreCompleto ?? '').trim().replace(/\s+/g, ' ');
  const ape = String(apellido ?? '').trim().replace(/\s+/g, ' ');
  if (completo && ape && completo.toLowerCase().endsWith(ape.toLowerCase())) {
    const resto = completo.slice(0, completo.length - ape.length).trim();
    if (resto) return resto;
  }
  return dividirNombreCompleto(completo).nombre;
}

/**
 * Divide un nombre completo escrito libremente al dar de alta un cliente y
 * coloca cada parte en su campo correspondiente (nunca un nombre en Apellido).
 *
 * Si se usa una coma o una barra, esa es la separación exacta: lo que va antes
 * son los nombres y lo que va después son los apellidos
 * (ej.: "JUAN CARLOS, PEREZ GOMEZ").
 *
 * Sin separador, se aplica la regla elegida:
 *  - 1 palabra  → nombre: 1, apellido: 0
 *  - 2 palabras → nombre: 1, apellido: 1
 *  - 3 palabras → nombre: 2, apellido: 1  (dos nombres y un apellido)
 *  - 4 o más    → nombre: 2, apellido: el resto (dos nombres y dos apellidos)
 */
export function dividirNombreParaAlta(nombreCompleto?: string | null): { nombre: string; apellido: string } {
  const texto = String(nombreCompleto ?? '').trim();
  if (!texto) return { nombre: '', apellido: '' };

  const separador = texto.search(/[,/]/);
  if (separador >= 0) {
    return {
      nombre: texto.slice(0, separador).trim().replace(/\s+/g, ' '),
      apellido: texto.slice(separador + 1).trim().replace(/\s+/g, ' ')
    };
  }

  const partes = texto.split(/\s+/).filter(Boolean);
  if (partes.length === 1) return { nombre: partes[0], apellido: '' };
  const corte = partes.length >= 3 ? 2 : 1;
  return {
    nombre: partes.slice(0, corte).join(' '),
    apellido: partes.slice(corte).join(' ')
  };
}

/** Une nombre y apellido en el texto que se guarda y se muestra en la orden. */
export function unirNombreApellido(nombre?: string | null, apellido?: string | null): string {
  return [nombre, apellido]
    .map(valor => String(valor ?? '').trim())
    .filter(Boolean)
    .join(' ');
}
