import { Injectable, Pipe, PipeTransform, computed, effect, inject, signal } from '@angular/core';
import { ClaveTexto, EN, ES } from '../i18n/textos';
import { TASAS } from '../utils/moneda';

export type Idioma = 'es' | 'en';
export type MonedaVista = 'PEN' | 'USD' | 'EUR';

const CLAVE_IDIOMA = 'kampu_idioma';
const CLAVE_MONEDA = 'kampu_moneda';

function leer(clave: string): string | null {
  try { return localStorage.getItem(clave); } catch { return null; }
}

function guardar(clave: string, valor: string) {
  try { localStorage.setItem(clave, valor); } catch { }
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly idioma = signal<Idioma>(this.inicial());
  readonly locale = computed(() => this.idioma() === 'en' ? 'en-US' : 'es-PE');

  constructor() {
    effect(() => {
      const idioma = this.idioma();
      guardar(CLAVE_IDIOMA, idioma);
      document.documentElement.lang = idioma === 'en' ? 'en' : 'es';
    });
  }

  cambiar(idioma: Idioma) {
    this.idioma.set(idioma);
  }

  t(clave: ClaveTexto, params?: Record<string, string | number>): string {
    let texto = (this.idioma() === 'en' ? EN : ES)[clave] ?? ES[clave] ?? clave;
    if (params) for (const [k, v] of Object.entries(params)) texto = texto.split('{' + k + '}').join(String(v));
    return texto;
  }

  private inicial(): Idioma {
    const guardado = leer(CLAVE_IDIOMA);
    if (guardado === 'es' || guardado === 'en') return guardado;
    const nav = typeof navigator !== 'undefined' ? (navigator.language || '').toLowerCase() : '';
    return nav.startsWith('es') || nav === '' ? 'es' : 'en';
  }
}

@Injectable({ providedIn: 'root' })
export class MonedaService {
  private i18n = inject(I18nService);
  readonly moneda = signal<MonedaVista>(this.inicial());
  readonly tasa = computed(() => TASAS[this.moneda()] ?? 1);

  constructor() {
    effect(() => guardar(CLAVE_MONEDA, this.moneda()));
  }

  cambiar(moneda: MonedaVista) {
    this.moneda.set(moneda);
  }

  precio(montoPen: number | null | undefined): string {
    if (montoPen == null) return '—';
    const moneda = this.moneda();
    const valor = moneda === 'PEN' ? montoPen : montoPen / this.tasa();
    const numero = new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 0 }).format(Math.round(valor));
    return (moneda === 'PEN' ? 'S/ ' : moneda === 'USD' ? 'US$ ' : '€ ') + numero;
  }

  nombre(): string {
    const m = this.moneda();
    if (this.i18n.idioma() === 'en') return m === 'USD' ? 'US dollars' : m === 'EUR' ? 'euros' : 'soles';
    return m === 'USD' ? 'dólares' : m === 'EUR' ? 'euros' : 'soles';
  }

  private inicial(): MonedaVista {
    const guardado = leer(CLAVE_MONEDA);
    return guardado === 'USD' || guardado === 'EUR' || guardado === 'PEN' ? guardado : 'PEN';
  }
}

@Pipe({ name: 't', standalone: true, pure: false })
export class TraducirPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(clave: ClaveTexto, params?: Record<string, string | number>): string {
    return this.i18n.t(clave, params);
  }
}
