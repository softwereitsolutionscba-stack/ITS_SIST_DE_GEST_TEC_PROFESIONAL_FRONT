import { strFromU8, unzipSync } from 'fflate';

import { crearExcel } from './excel.utils';

describe('crearExcel', () => {
  const hoja = (filas: any[]) => strFromU8(unzipSync(crearExcel<any>('Órdenes', [
    { titulo: 'Cliente', valor: f => f.nombre },
    { titulo: 'Fecha', valor: f => f.fecha, tipo: 'fecha' },
    { titulo: 'Importe', valor: f => f.importe, tipo: 'importe' }
  ], filas))['xl/worksheets/sheet1.xml']);

  it('guarda fechas e importes como números y protege los textos', () => {
    const xml = hoja([{ nombre: 'Pérez & <Hijos>', fecha: '26/12/2026', importe: 20000.5 }]);
    expect(xml).toContain('Pérez &amp; &lt;Hijos&gt;');
    expect(xml).toContain('<c r="B2" s="3"><v>46382</v></c>');
    expect(xml).toContain('<c r="C2" s="2"><v>20000.5</v></c>');
    expect(new DOMParser().parseFromString(xml, 'application/xml').querySelector('parsererror')).toBeNull();
  });

  it('un texto que empieza con «=» queda como texto y los vacíos no se escriben', () => {
    const xml = hoja([{ nombre: '=1+1' }]);
    expect(xml).toContain('t="inlineStr"><is><t xml:space="preserve">=1+1</t>');
    expect(xml).not.toContain('r="B2"');
  });
});
