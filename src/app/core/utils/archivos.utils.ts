/** Descarga un archivo generado en el navegador. */
export function descargarArchivo(contenido: Uint8Array, nombre: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([contenido as BlobPart], { type: tipo }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
