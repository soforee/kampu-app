export interface ColumnaCsv<T> {
  titulo: string;
  valor: (fila: T) => string | number | null | undefined;
}

function celda(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  const texto = typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : String(v);
  return /[;"\n\r]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
}

export function generarCsv<T>(columnas: ColumnaCsv<T>[], filas: T[]): string {
  const lineas = [columnas.map(c => celda(c.titulo)).join(';')];
  for (const f of filas) lineas.push(columnas.map(c => celda(c.valor(f))).join(';'));
  return '﻿' + lineas.join('\r\n') + '\r\n';
}

export function descargarCsv<T>(nombre: string, columnas: ColumnaCsv<T>[], filas: T[]) {
  const blob = new Blob([generarCsv(columnas, filas)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre.endsWith('.csv') ? nombre : nombre + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
