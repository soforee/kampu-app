import { signal } from '@angular/core';

export type Direccion = 'asc' | 'desc';

export class Orden<C extends string> {
  readonly estado = signal<{ col: C | null; dir: Direccion }>({ col: null, dir: 'asc' });

  constructor(col: C | null = null, dir: Direccion = 'asc') {
    this.estado.set({ col, dir });
  }

  alternar(col: C) {
    const e = this.estado();
    this.estado.set(e.col === col ? { col, dir: e.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'asc' });
  }

  aplicar<T>(filas: T[], valores: Record<C, (f: T) => string | number | null | undefined>): T[] {
    const { col, dir } = this.estado();
    if (!col) return filas;
    const valor = valores[col];
    const signo = dir === 'asc' ? 1 : -1;
    return [...filas].sort((a, b) => {
      const x = valor(a), y = valor(b);
      if (x === y) return 0;
      if (x === null || x === undefined || x === '') return 1;
      if (y === null || y === undefined || y === '') return -1;
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')) * signo;
    });
  }

  aria(col: C): 'ascending' | 'descending' | 'none' {
    const e = this.estado();
    return e.col !== col ? 'none' : e.dir === 'asc' ? 'ascending' : 'descending';
  }

  flecha(col: C): string {
    const e = this.estado();
    return e.col !== col ? '↕' : e.dir === 'asc' ? '↑' : '↓';
  }
}
