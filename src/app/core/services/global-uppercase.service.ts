/**
 * Transforma a mayúsculas TODO campo editable del sistema, sin importar en qué
 * módulo (lazy-loaded, standalone o NgModule) se encuentre.
 *
 * Se instala una sola vez al arrancar la app mediante APP_INITIALIZER.
 * Quedan excluidos:
 *  - El formulario de login (app-login): usuario y contraseña se respetan tal cual.
 *  - Los campos type="password" del propio sistema (alta de usuarios y licencia),
 *    para no alterar credenciales ya guardadas.
 *  - Los campos type="email": el email en mayúsculas es rechazado por la
 *    validación, por eso se respeta tal como se escribe.
 */

const CAMPOS_TEXTUALES = ['text', 'search', 'tel', 'url', 'textarea'];

function esCampoEditable(target: EventTarget | null): HTMLInputElement | HTMLTextAreaElement | null {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return null;
  const tag = el.tagName.toLowerCase();
  if (tag !== 'input' && tag !== 'textarea') return null;
  if ((el as HTMLInputElement).readOnly || (el as HTMLInputElement).disabled) return null;
  if (tag === 'input') {
    const tipo = ((el as HTMLInputElement).type || 'text').toLowerCase();
    // Contraseñas y emails se escriben tal cual (el email en mayúsculas no valida).
    if (tipo === 'password' || tipo === 'email') return null;
    if (!CAMPOS_TEXTUALES.includes(tipo) && tipo !== 'text') return null;
  }
  // El login se escribe tal cual.
  if (el.closest('app-login, app-cambiar-contrasena')) return null;
  return el as HTMLInputElement | HTMLTextAreaElement;
}

function notificarAngular(el: HTMLInputElement | HTMLTextAreaElement): void {
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function inicializarMayusculasGlobales(): () => void {
  return () => {
    if (typeof document === 'undefined') return;

    // Antes de insertar texto: lo convertimos a mayúsculas y preservamos el cursor.
    document.addEventListener('beforeinput', (event: Event) => {
      const inputEvent = event as InputEvent;
      const el = esCampoEditable(inputEvent.target);
      if (!el) return;

      // Composición (tildes/IME): se resuelve en compositionend.
      if (inputEvent.isComposing || inputEvent.inputType === 'insertCompositionText') return;

      const dato = inputEvent.data;
      // Borrados y acciones sin textoinsertado se dejan al navegador.
      if (!dato) return;

      const mayuscula = dato.toUpperCase();
      if (mayuscula === dato) return;

      inputEvent.preventDefault();
      const inicio = el.selectionStart ?? el.value.length;
      const fin = el.selectionEnd ?? el.value.length;
      el.value = el.value.slice(0, inicio) + mayuscula + el.value.slice(fin);
      const posicion = inicio + mayuscula.length;
      el.setSelectionRange(posicion, posicion);
      notificarAngular(el);
    }, true);

    // Al enfocar: mayusculiza valores precargados (edición de órdenes, etc.).
    document.addEventListener('focusin', (event: Event) => {
      const el = esCampoEditable((event as FocusEvent).target);
      if (!el) return;
      const mayuscula = el.value.toUpperCase();
      if (el.value !== mayuscula) {
        el.value = mayuscula;
        notificarAngular(el);
      }
    }, true);

    // Fin de composición (tildes, acentos, IME).
    document.addEventListener('compositionend', (event: Event) => {
      const el = esCampoEditable((event as CompositionEvent).target);
      if (!el) return;
      const mayuscula = el.value.toUpperCase();
      if (el.value !== mayuscula) {
        el.value = mayuscula;
        notificarAngular(el);
      }
    }, true);
  };
}
