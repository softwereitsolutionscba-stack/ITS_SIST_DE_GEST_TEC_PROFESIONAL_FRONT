import { strToU8, zipSync } from 'fflate';

import { descargarArchivo } from './archivos.utils';
import { fechaISO, hoyISO } from './fechas.utils';

export interface ColumnaExcel<T> {
  titulo: string;
  valor: (fila: T) => string | number | null | undefined;
  /** Los importes y las fechas quedan como tales, para sumar y ordenar en Excel. */
  tipo?: 'texto' | 'numero' | 'importe' | 'fecha';
}

const ESTILO = { texto: 0, encabezado: 1, importe: 2, fecha: 3, numero: 0 };
const TIPO = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CABECERA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function escapar(texto: string): string {
  return texto
    // Caracteres de control que Excel no admite.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function letra(indice: number): string {
  return (indice >= 26 ? letra(Math.floor(indice / 26) - 1) : '') + String.fromCharCode(65 + indice % 26);
}

/** Excel cuenta los días desde el 30/12/1899. */
function numeroDeFecha(iso: string): number {
  return Date.parse(iso + 'T00:00:00Z') / 86_400_000 + 25_569;
}

function celda(ref: string, valor: string | number | null | undefined, tipo: NonNullable<ColumnaExcel<unknown>['tipo']>): string {
  if (valor === null || valor === undefined || valor === '') return '';
  if (tipo === 'fecha') {
    const iso = fechaISO(String(valor));
    if (iso) return `<c r="${ref}" s="${ESTILO.fecha}"><v>${numeroDeFecha(iso)}</v></c>`;
  }
  if ((tipo === 'numero' || tipo === 'importe') && Number.isFinite(Number(valor))) {
    return `<c r="${ref}" s="${ESTILO[tipo]}"><v>${Number(valor)}</v></c>`;
  }
  return texto(ref, String(valor), ESTILO.texto);
}

function texto(ref: string, valor: string, estilo: number): string {
  return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor.slice(0, 32_767))}</t></is></c>`;
}

/** Arma el archivo .xlsx: una hoja con encabezado fijo y filtros. */
export function crearExcel<T>(hoja: string, columnas: ColumnaExcel<T>[], filas: T[]): Uint8Array {
  const datos = filas.map(fila => columnas.map(c => c.valor(fila)));
  const anchos = columnas.map((c, i) =>
    Math.min(50, Math.max(c.titulo.length + 4, 11, ...datos.map(d => String(d[i] ?? '').length + 2))));
  const ultima = `${letra(columnas.length - 1)}${filas.length + 1}`;
  const nombre = escapar(hoja.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));

  const partes: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${TIPO}" xmlns:r="${REL}"><sheets><sheet name="${nombre}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${nombre.replace(/'/g, "''")}'!$A$1:$${letra(columnas.length - 1)}$${filas.length + 1}</definedName></definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${TIPO}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;\\ #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF00685F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${TIPO}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${columnas.map((c, i) => texto(`${letra(i)}1`, c.titulo, ESTILO.encabezado)).join('')}</row>${datos.map((d, f) => `<row r="${f + 2}">${d.map((v, i) => celda(`${letra(i)}${f + 2}`, v, columnas[i].tipo ?? 'texto')).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${ultima}"/></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(partes).map(([ruta, xml]) => [ruta, strToU8(CABECERA + xml)])));
}

/** Descarga las filas como `nombre-AAAA-MM-DD.xlsx`. */
export function exportarExcel<T>(nombre: string, columnas: ColumnaExcel<T>[], filas: T[]): void {
  descargarArchivo(
    crearExcel(nombre, columnas, filas),
    `${nombre.toLowerCase().replace(/\s+/g, '-')}-${hoyISO()}.xlsx`,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}
