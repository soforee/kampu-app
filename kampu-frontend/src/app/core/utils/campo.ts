import { addDays, diasHasta, hoy } from './date.util';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

export function tituloDia(iso: string): string {
  const d = diasHasta(iso);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  const [y, m, dia] = iso.slice(0, 10).split('-').map(Number);
  const f = new Date(y, m - 1, dia);
  return `${DIAS[f.getDay()]} ${dia} ${MESES[m - 1]}`;
}

export function enCuanto(fechaHora: string, ahora = Date.now()): string {
  const min = Math.round((new Date(fechaHora).getTime() - ahora) / 60000);
  if (Math.abs(min) < 1) return 'ahora';
  const abs = Math.abs(min);
  const texto = abs < 60 ? `${abs} min` : abs < 60 * 24 ? `${Math.floor(abs / 60)} h${abs % 60 >= 10 ? ' ' + (abs % 60) + ' min' : ''}`
    : `${Math.round(abs / 1440)} día(s)`;
  return min > 0 ? `en ${texto}` : `hace ${texto}`;
}

export interface Vencimiento { texto: string; fecha: string; dias: number; nivel: 'vencido' | 'pronto' }

export function porVencer(texto: string, fecha: string | null | undefined, margen = 30): Vencimiento | null {
  if (!fecha) return null;
  const dias = diasHasta(fecha);
  if (dias > margen) return null;
  return { texto, fecha, dias, nivel: dias < 0 ? 'vencido' : 'pronto' };
}

export function textoVencimiento(v: Vencimiento): string {
  if (v.dias < 0) return `${v.texto} vencido hace ${-v.dias} día(s)`;
  if (v.dias === 0) return `${v.texto} vence hoy`;
  return `${v.texto} vence en ${v.dias} día(s)`;
}

export function grupoDeFecha(iso: string): { clave: string; titulo: string; orden: number } {
  const d = diasHasta(iso);
  if (d < 0) return { clave: 'antes', titulo: 'Días anteriores', orden: 10000 };
  return { clave: iso.slice(0, 10), titulo: tituloDia(iso), orden: d };
}

export function fechaDelDia(inicio: string, dia: number): string {
  return addDays(inicio.slice(0, 10), dia - 1);
}

export function diaActual(inicio: string, fin: string): number {
  const total = diasHasta(fin) - diasHasta(inicio) + 1;
  return Math.min(Math.max(1 - diasHasta(inicio), 1), total);
}

export function esHoy(iso: string): boolean { return iso.slice(0, 10) === hoy(); }
