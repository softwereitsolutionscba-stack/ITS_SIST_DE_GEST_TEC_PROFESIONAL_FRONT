import { formatearFechaDocumento } from '../../core/utils/fechas.utils';
import { jsPDF } from 'jspdf';
import { ACLARACION_HORAS, RegistroHoraDesarrollo, formatearDuracion, minutosRegistro } from './hora-desarrollo.model';

export interface InformeHorasDatos {
  proyecto: string;
  desde: string;
  hasta: string;
  registros: RegistroHoraDesarrollo[];
  totalMinutos: number;
  valorHora: number;
  moneda: string;
  valorEstimado: number;
  generadoEn: string;
}

function formatearImporte(valor: number, moneda: string): string {
  return `${moneda} ${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(valor)}`;
}

/** Genera el informe PDF en memoria; se carga de forma diferida desde el componente. */
export function generarPdfHoras(datos: InformeHorasDatos): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const ancho = doc.internal.pageSize.getWidth() - 28;
  let y = 18;

  const nuevaPaginaSiHaceFalta = (altura: number) => {
    if (y + altura > doc.internal.pageSize.getHeight() - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // Blanco y negro: sin fondos ni colores, solo negro sobre blanco.
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(0, 0, 0);
  doc.setTextColor(0, 0, 0);
  doc.rect(14, y - 8, ancho, 12, 'S');
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('MESA DE AYUDA - SOPORTE - INFORME DE HORAS DE DESARROLLO', 18, y);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  y += 12;

  doc.setFontSize(9);
  doc.text(`Proyecto: ${datos.proyecto || 'Todos los proyectos'}`, 14, y);
  y += 5;
  doc.text(`Período: ${datos.desde ? formatearFechaDocumento(datos.desde) : 'Desde el inicio'} a ${datos.hasta ? formatearFechaDocumento(datos.hasta) : 'hoy'}`, 14, y);
  y += 5;
  doc.text(`Generado: ${datos.generadoEn}`, 14, y);
  y += 8;

  doc.setDrawColor(0, 0, 0);
  doc.line(14, y - 2, 14 + ancho, y - 2);
  doc.setFont('helvetica', 'bold');
  doc.text('Fecha', 14, y + 3);
  doc.text('Proyecto / Módulo', 38, y + 3);
  doc.text('Actividad', 100, y + 3);
  doc.text('Tiempo', 155, y + 3);
  doc.text('Estado', 180, y + 3);
  y += 6;
  doc.setFont('helvetica', 'normal');

  for (const registro of datos.registros) {
    nuevaPaginaSiHaceFalta(12);
    const horas = Math.floor(minutosRegistro(registro) / 60);
    const minutos = minutosRegistro(registro) % 60;
    doc.setFontSize(8);
    doc.text(formatearFechaDocumento(registro.fecha), 14, y);
    doc.text(doc.splitTextToSize(registro.proyecto.slice(0, 46), 58)[0] ?? '', 38, y);
    doc.text(doc.splitTextToSize(registro.actividad.slice(0, 24), 50)[0] ?? '', 100, y);
    doc.text(formatearDuracion(horas, minutos), 155, y);
    doc.text(registro.estado, 180, y);
    y += 4;
    doc.setTextColor(0, 0, 0);
    doc.text(doc.splitTextToSize(registro.descripcion, ancho - 4).slice(0, 2).join(' '), 16, y);
    doc.setTextColor(0, 0, 0);
    y += 7;
  }

  nuevaPaginaSiHaceFalta(32);
  y += 3;
  doc.setDrawColor(0, 0, 0);
  doc.line(14, y, 14 + ancho, y);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TOTALES ACUMULADOS', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.text(`Horas registradas: ${formatearDuracion(Math.floor(datos.totalMinutos / 60), datos.totalMinutos % 60)}`, 14, y);
  y += 5;
  doc.text(`Valor de referencia por hora: ${formatearImporte(datos.valorHora, datos.moneda)}`, 14, y);
  y += 5;
  doc.text(`Valor estimativo: ${formatearImporte(datos.valorEstimado, datos.moneda)}`, 14, y);
  y += 8;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text(doc.splitTextToSize(ACLARACION_HORAS, ancho), 14, y);

  return doc;
}

export function descargarPdfHoras(datos: InformeHorasDatos, nombre = 'informe-horas-desarrollo.pdf'): void {
  generarPdfHoras(datos).save(nombre);
}
