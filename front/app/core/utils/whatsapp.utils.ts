/** Teléfono de soporte de IT Solutions - Softwere, desarrollador del sistema. */
export const TELEFONO_SOPORTE_DESARROLLADOR = '3517889788';

/** Nombre del destinatario que aparece en los mensajes preparados para WhatsApp. */
export const NOMBRE_SOPORTE_DESARROLLADOR = 'SOPORTE TÉCNICO IT SOLUTIONS - SOFTWERE';

/**
 * Convierte un teléfono argentino cargado en formato local (con el 0 de larga
 * distancia y el 15 de celular, ej: "0351 15-788-9788") al formato
 * internacional que necesita wa.me (54 9 + código de área + número, sin el 0
 * ni el 15). Si no llega a un número con pinta válida, devuelve ''.
 */
export function normalizarTelefonoWhatsApp(telefono: string | undefined | null): string {
  let digitos = (telefono || '').replace(/\D/g, '');
  if (!digitos) return '';

  if (digitos.startsWith('54')) {
    const resto = digitos.slice(2);
    digitos = resto.startsWith('9') ? digitos : `549${resto}`;
  } else {
    if (digitos.startsWith('0')) digitos = digitos.slice(1);
    // El "15" de celular aparece pegado después del código de área
    // (códigos de área argentinos van de 2 a 4 dígitos).
    for (const largoCodigoArea of [2, 3, 4]) {
      if (digitos.slice(largoCodigoArea, largoCodigoArea + 2) === '15') {
        digitos = digitos.slice(0, largoCodigoArea) + digitos.slice(largoCodigoArea + 2);
        break;
      }
    }
    digitos = `549${digitos}`;
  }

  // Un celular argentino en formato internacional queda en 12-13 dígitos
  // (549 + área + número). Si no llega a eso, o el número local es el mismo
  // dígito repetido (dato de prueba tipo "0000000000"), no lo consideramos válido.
  const local = digitos.slice(3);
  const largoValido = digitos.length >= 12 && digitos.length <= 13;
  const noEsRelleno = !/^(\d)\1+$/.test(local);
  return largoValido && noEsRelleno ? digitos : '';
}

export function linkWhatsApp(telefono: string | undefined | null, mensaje: string): string {
  const numero = normalizarTelefonoWhatsApp(telefono);
  return numero
    ? `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`
    : `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
}
