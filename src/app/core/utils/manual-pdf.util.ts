/** Genera un PDF explicativo completo a partir del contenido renderizado del manual de Ayuda. */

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
  doc.setFillColor(0, 104, 95);
  doc.rect(0, 0, ancho, 62, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text('IT Solutions - Softwere', margen, 30);
  doc.setFontSize(14);
  doc.text('Manual completo del sistema', margen, 43);
  doc.setFontSize(10);
  doc.text(`Version ${version}`, margen, 53);

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text(subtitulo, margen, 78, { maxWidth: anchoUtil });

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Documento generado el ${new Date().toLocaleDateString('es-AR')}. ` +
    'Incluye la totalidad de los apartados, procedimientos, novedades y configuraciones del sistema.',
    margen, 96, { maxWidth: anchoUtil }
  );

  let y = 118;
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
  const capitulos = bloques.filter(b => b.tipo === 'h2');
  for (const cap of capitulos) {
    if (y > limiteInferior - 8) { doc.addPage(); y = margen; }
    doc.text(`•  ${cap.texto}`, margen + 3, y, { maxWidth: anchoUtil - 3 });
    y += 6;
  }

  // ── Desarrollo ─────────────────────────────────────────────
  doc.addPage();
  y = margen;

  const nuevaPagina = () => {
    doc.addPage();
    y = margen;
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

  for (const b of bloques) {
    if (b.tipo === 'h2') {
      if (y > limiteInferior - 26) nuevaPagina();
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

  // ── Pie de página con numeración ───────────────────────────
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(214, 231, 226);
    doc.line(margen, limiteInferior + 2, ancho - margen, limiteInferior + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`${titulo} · ${version}`, margen, limiteInferior + 7);
    doc.text(`Página ${p} de ${total}`, ancho - margen, limiteInferior + 7, { align: 'right' });
  }

  doc.save('Manual_Completo_IT_Solutions_Gestion_Tecnica.pdf');
}
