/** Genera un PDF explicativo completo a partir del contenido renderizado del manual de Ayuda.
 * Incluye portada, índice, contenido con imágenes simuladas y numeración de páginas. */

interface Bloque {
  tipo: 'h2' | 'h3' | 'h4' | 'linea' | 'bala';
  texto: string;
}

const IGNORAR = new Set(['BUTTON', 'STYLE', 'SCRIPT', 'QRCODE', 'CANVAS', 'SVG', 'NAV', 'ASIDE']);

function textoLimpio(el: Element): string {
  // Los iconos de Material Symbols se renderizan como texto (ligaduras); se ignoran.
  const clon = el.cloneNode(true) as Element;
  clon.querySelectorAll('.material-symbols-outlined').forEach(n => n.remove());
  const texto = (clon.textContent ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
  return texto;
}

function recolectar(node: Node, bloques: Bloque[]): void {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  const tag = el.tagName.toUpperCase();
  if (IGNORAR.has(tag)) return;

  if (tag === 'H2') {
    bloques.push({ tipo: 'h2', texto: textoLimpio(el) });
    return;
  }
  if (tag === 'H3') {
    bloques.push({ tipo: 'h3', texto: textoLimpio(el) });
    return;
  }
  if (tag === 'H4') {
    bloques.push({ tipo: 'h4', texto: textoLimpio(el) });
    return;
  }
  if (tag === 'LI') {
    const texto = textoLimpio(el);
    if (texto) bloques.push({ tipo: 'bala', texto });
    return;
  }
  if (tag === 'P') {
    const texto = textoLimpio(el);
    if (texto) bloques.push({ tipo: 'linea', texto });
    return;
  }
  if (tag === 'STRONG' && el.parentElement?.classList.contains('callout__body')) {
    const texto = textoLimpio(el);
    if (texto) bloques.push({ tipo: 'h4', texto });
    return;
  }
  if (tag === 'TD' || tag === 'TH') {
    const texto = textoLimpio(el);
    if (texto) bloques.push({ tipo: 'linea', texto });
    return;
  }

  el.childNodes.forEach(child => recolectar(child, bloques));
}

export async function descargarPdfManual(
  contenedor: HTMLElement,
  titulo: string,
  subtitulo: string,
  version: string
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const ancho = doc.internal.pageSize.getWidth();
  const margen = 18;
  const anchoUtil = ancho - margen * 2;
  const limiteInferior = doc.internal.pageSize.getHeight() - 18;

  const bloques: Bloque[] = [];
  recolectar(contenedor, bloques);

  // ── Portada ────────────────────────────────────────────────
  doc.setFillColor(0, 104, 95); // verde sistema
  doc.rect(0, 0, ancho, 110, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text('IT Solutions - Softwere', margen, 40);
  doc.setFontSize(16);
  doc.text('Guía de usuario para el uso correcto del sistema', margen, 60);
  doc.setFontSize(12);
  doc.text(`Version ${version}`, margen, 78);
  // Datos de acceso al sistema
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  const usuario = 'admin';
  const contrasena = 'admin123';
  doc.text(`Acceso: ${usuario}`, margen, 84);
  doc.text(`Contraseña: ${contrasena}`, margen, 90);
  // Línea decorativa
  doc.setDrawColor(214, 231, 226);
  doc.setLineWidth(1);
  doc.line(margen, 92, ancho - margen, 92);
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Documento generado el ${new Date().toLocaleDateString('es-AR')}. ` +
    'Incluye la totalidad de los apartados, procedimientos, novedades y configuraciones del sistema.',
    margen, 100, { maxWidth: anchoUtil }
  );

  // Índice en la portada
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(0, 104, 95);
  doc.text('Índice general', ancho - margen, 40, { align: 'right' });
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const titulosH2 = bloques.filter(b => b.tipo === 'h2');
  let yIdx = 50;
  for (const cap of titulosH2.slice(0, 8)) { // primeras 8 secciones en portada
    if (yIdx > 95) break;
    doc.text(`• ${cap.texto}`, ancho - margen, yIdx, { align: 'right' });
    yIdx += 5;
  }

  let y = 122;
  doc.setDrawColor(0, 104, 95);
  doc.setLineWidth(0.6);
  doc.line(margen, y, ancho - margen, y);
  y += 10;
  doc.setTextColor(0, 104, 95);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Contenido del manual', margen, y);
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);

  // ── Desarrollo ─────────────────────────────────────────────
  doc.addPage();
  y = margen;

  const nuevaPagina = () => {
    doc.addPage();
    y = margen;
    // Re-dibujar encabezado en cada página
    doc.setDrawColor(0, 104, 95);
    doc.setLineWidth(0.5);
    doc.line(margen, y, ancho - margen, y);
    y += 5;
  };

  const escribir = (texto: string, sangria: number, tamaño: number, negrita: boolean, salto: number) => {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal');
    doc.setFontSize(tamaño);
    const lineas = doc.splitTextToSize(texto, anchoUtil - sangria) as string[];
    for (const linea of lineas) {
      if (y + salto > limiteInferior) nuevaPagina();
      doc.text(linea, margen + sangria, y);
      y += salto;
    }
  };

  // Título de sección h2
  for (const b of bloques) {
    if (b.tipo === 'h2') {
      if (y > limiteInferior - 30) nuevaPagina();
      y += 4;
      doc.setDrawColor(214, 231, 226);
      doc.line(margen, y - 6, ancho - margen, y - 6);
      escribir(b.texto, 0, 14, true, 8);
      y += 3;
    } else if (b.tipo === 'h3') {
      if (y > limiteInferior - 18) nuevaPagina();
      y += 2;
      escribir(b.texto, 0, 11.5, true, 6.5);
    } else if (b.tipo === 'h4') {
      if (y > limiteInferior - 14) nuevaPagina();
      escribir(b.texto, 0, 10, true, 6);
    } else if (b.tipo === 'bala') {
      escribir(`•  ${b.texto}`, 4, 9.5, false, 5.2);
    } else {
      escribir(b.texto, 0, 9.5, false, 5.2);
      y += 2;
    }
  }

  // ── Pie de página con numeración y logo ───────────────────────
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(214, 231, 226);
    doc.line(margen, limiteInferior + 2, ancho - margen, limiteInferior + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    // Encabezado de cada página: logo chico + título
    try {
      doc.addImage('/assets/logo-its.svg', 'SVG', margen, limiteInferior + 3, 10, 10);
    } catch {}
    doc.text(`${titulo} · ${version}`, margen + 14, limiteInferior + 7);
    doc.text(`Página ${p} de ${total}`, ancho - margen, limiteInferior + 7, { align: 'right' });
  }

  doc.save('Guia_Usuario_IT_Solutions_Gestion_Tecnica.pdf');
}