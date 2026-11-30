import { Moneda } from '../models';

export const TASAS: { [moneda: string]: number } = { PEN: 1, USD: 3.75, EUR: 4.05 };

export function aPEN(monto: number, moneda: Moneda): number {
  return redondear(monto * TASAS[moneda]);
}

export function redondear(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const FORMATO_SOLES = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function soles(monto: number | null | undefined): string {
  return 'S/ ' + FORMATO_SOLES.format(monto ?? 0);
}
