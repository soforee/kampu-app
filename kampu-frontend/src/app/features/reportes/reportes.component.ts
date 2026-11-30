import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Reserva } from '../../core/models';
import { TourStore } from '../../core/services/tour-store.service';
import { ColumnaCsv, descargarCsv } from '../../core/utils/csv';
import { hoy } from '../../core/utils/date.util';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { TarjetaDatoComponent } from '../../shared/tarjeta-dato.component';

type Periodo = 'mes' | '3m' | '6m' | 'anio' | 'libre';

interface FilaGrupo { clave: string; nombre: string; reservas: number; pasajeros: number; vendido: number; cobrado: number; }
interface FilaCobro { reserva: Reserva; codigo: string; cliente: string; paquete: string; salida: string; dias: number | null; }

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe, RouterLink, IconComponent, PageHeaderComponent, TarjetaDatoComponent],
  template: `
    <app-page-header titulo="Reportes" subtitulo="Ventas, cobros y cuentas por cobrar para decidir con datos." />

    <div class="toolbar">
      <div class="seg" role="group" aria-label="Periodo">
        @for (p of periodos; track p.valor) {
          <button type="button" class="seg-btn" [class.on]="periodo() === p.valor" (click)="elegir(p.valor)">{{ p.texto }}</button>
        }
      </div>
      <label class="sr-only" for="rep-desde">Desde</label>
      <input id="rep-desde" type="date" class="field !w-auto" [ngModel]="desde()" (ngModelChange)="desde.set($event); periodo.set('libre')" [max]="hasta()">
      <span class="text-sm text-zinc-600">a</span>
      <label class="sr-only" for="rep-hasta">Hasta</label>
      <input id="rep-hasta" type="date" class="field !w-auto" [ngModel]="hasta()" (ngModelChange)="hasta.set($event); periodo.set('libre')" [min]="desde()">
    </div>

    <div class="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <app-tarjeta-dato etiqueta="Vendido" icono="ticket" [valor]="(totales().vendido | currency:'S/') ?? ''" [detalle]="totales().reservas + ' reserva(s) no anuladas'" />
      <app-tarjeta-dato etiqueta="Cobrado" icono="wallet" [valor]="(totales().cobrado | currency:'S/') ?? ''" detalle="Pagos aprobados en el periodo" />
      <app-tarjeta-dato etiqueta="Pasajeros" icono="users" [valor]="totales().pasajeros" detalle="En las reservas vendidas" />
      <app-tarjeta-dato etiqueta="Ticket promedio" icono="chart" [valor]="(totales().promedio | currency:'S/') ?? ''" detalle="Vendido por reserva" />
    </div>

    <div class="grid gap-6 xl:grid-cols-2">
      <section class="card overflow-hidden xl:col-span-2">
        <div class="card-header flex items-center justify-between gap-3">
          <div><h2 class="card-title">Ventas por mes</h2><p class="text-xs text-zinc-600">Según la fecha de la reserva; cobrado según la fecha del pago.</p></div>
          <button type="button" class="btn-light btn-sm" (click)="exportarMeses()" [disabled]="!porMes().length"><app-icon name="download" size="w-4 h-4" /> CSV</button>
        </div>
        @if (porMes().length) {
          <div class="relative overflow-x-auto">
            <table class="tbl">
              <thead><tr><th class="th">Mes</th><th class="th text-right">Reservas</th><th class="th text-right">Pasajeros</th><th class="th text-right">Vendido</th><th class="th text-right">Cobrado</th><th class="th w-1/3"><span class="sr-only">Gráfico</span></th></tr></thead>
              <tbody>
                @for (f of porMes(); track f.clave) {
                  <tr>
                    <td class="td whitespace-nowrap text-zinc-900">{{ f.nombre }}</td>
                    <td class="td text-right tabular-nums">{{ f.reservas }}</td>
                    <td class="td text-right tabular-nums">{{ f.pasajeros }}</td>
                    <td class="td whitespace-nowrap text-right tabular-nums text-zinc-900">{{ f.vendido | currency:'S/' }}</td>
                    <td class="td whitespace-nowrap text-right tabular-nums">{{ f.cobrado | currency:'S/' }}</td>
                    <td class="td"><div class="h-2 overflow-hidden rounded-full bg-zinc-100" [attr.aria-label]="'Vendido: ' + (f.vendido | currency:'S/')"><div class="h-full rounded-full bg-brand-600" [style.width.%]="barra(f.vendido, maxMes())"></div></div></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <div class="empty"><app-icon name="chart" size="w-6 h-6" /><p>No hay ventas ni cobros en este periodo.</p></div> }
      </section>

      <section class="card overflow-hidden">
        <div class="card-header flex items-center justify-between gap-3">
          <h2 class="card-title">Por paquete</h2>
          <button type="button" class="btn-light btn-sm" (click)="exportarGrupo('ventas-por-paquete', 'Paquete', porPaquete())" [disabled]="!porPaquete().length"><app-icon name="download" size="w-4 h-4" /> CSV</button>
        </div>
        @if (porPaquete().length) {
          <div class="relative overflow-x-auto">
            <table class="tbl">
              <thead><tr><th class="th">Paquete</th><th class="th text-right">Reservas</th><th class="th text-right">Pax</th><th class="th text-right">Vendido</th><th class="th text-right">%</th></tr></thead>
              <tbody>
                @for (f of porPaquete(); track f.clave) {
                  <tr>
                    <td class="td text-zinc-900">{{ f.nombre }}</td>
                    <td class="td text-right tabular-nums">{{ f.reservas }}</td>
                    <td class="td text-right tabular-nums">{{ f.pasajeros }}</td>
                    <td class="td whitespace-nowrap text-right tabular-nums text-zinc-900">{{ f.vendido | currency:'S/' }}</td>
                    <td class="td text-right tabular-nums text-zinc-600">{{ porcentaje(f.vendido) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <div class="empty"><p>Sin ventas en este periodo.</p></div> }
      </section>

      <section class="card overflow-hidden">
        <div class="card-header flex items-center justify-between gap-3">
          <div><h2 class="card-title">Por vendedor</h2><p class="text-xs text-zinc-600">Quién registró la reserva; las del portal figuran como "Portal web".</p></div>
          <button type="button" class="btn-light btn-sm" (click)="exportarGrupo('ventas-por-vendedor', 'Vendedor', porVendedor())" [disabled]="!porVendedor().length"><app-icon name="download" size="w-4 h-4" /> CSV</button>
        </div>
        @if (porVendedor().length) {
          <div class="relative overflow-x-auto">
            <table class="tbl">
              <thead><tr><th class="th">Vendedor</th><th class="th text-right">Reservas</th><th class="th text-right">Pax</th><th class="th text-right">Vendido</th><th class="th text-right">%</th></tr></thead>
              <tbody>
                @for (f of porVendedor(); track f.clave) {
                  <tr>
                    <td class="td text-zinc-900">{{ f.nombre }}</td>
                    <td class="td text-right tabular-nums">{{ f.reservas }}</td>
                    <td class="td text-right tabular-nums">{{ f.pasajeros }}</td>
                    <td class="td whitespace-nowrap text-right tabular-nums text-zinc-900">{{ f.vendido | currency:'S/' }}</td>
                    <td class="td text-right tabular-nums text-zinc-600">{{ porcentaje(f.vendido) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <div class="empty"><p>Sin ventas en este periodo.</p></div> }
      </section>

      <section class="card overflow-hidden xl:col-span-2">
        <div class="card-header flex flex-wrap items-center justify-between gap-3">
          <div><h2 class="card-title">Cuentas por cobrar</h2><p class="text-xs text-zinc-600">Reservas vigentes con saldo pendiente, al día de hoy (no depende del periodo).</p></div>
          <div class="flex items-center gap-3">
            <span class="text-sm text-zinc-600">Total: <b class="tabular-nums text-zinc-900">{{ totalPorCobrar() | currency:'S/' }}</b></span>
            <button type="button" class="btn-light btn-sm" (click)="exportarCobros()" [disabled]="!porCobrar().length"><app-icon name="download" size="w-4 h-4" /> CSV</button>
          </div>
        </div>
        @if (porCobrar().length) {
          <div class="relative overflow-x-auto">
            <table class="tbl tbl-tarjetas">
              <thead><tr><th class="th">Reserva</th><th class="th">Cliente</th><th class="th">Paquete</th><th class="th">Salida</th><th class="th text-right">Total</th><th class="th text-right">Pagado</th><th class="th text-right">Saldo</th></tr></thead>
              <tbody>
                @for (f of porCobrar(); track f.reserva.reservaId) {
                  <tr>
                    <td data-label="Reserva" class="td"><a [routerLink]="['/reservas', f.reserva.reservaId]" class="font-medium text-zinc-900 hover:underline">{{ f.codigo }}</a></td>
                    <td data-label="Cliente" class="td text-zinc-900">{{ f.cliente }}</td>
                    <td data-label="Paquete" class="td text-zinc-700">{{ f.paquete }}</td>
                    <td data-label="Salida" class="td whitespace-nowrap">
                      <span class="text-zinc-900">{{ f.salida ? (f.salida | date:'dd/MM/yyyy') : '—' }}</span>
                      @if (f.dias !== null) { <span class="ml-1 text-xs" [class]="f.dias < 0 ? 'text-rose-700' : f.dias <= 7 ? 'text-amber-800' : 'text-zinc-600'">{{ f.dias < 0 ? 'hace ' + (-f.dias) + ' d' : f.dias === 0 ? 'hoy' : 'en ' + f.dias + ' d' }}</span> }
                    </td>
                    <td data-label="Total" class="td whitespace-nowrap text-right tabular-nums">{{ f.reserva.montoTotal | currency:'S/' }}</td>
                    <td data-label="Pagado" class="td whitespace-nowrap text-right tabular-nums">{{ f.reserva.montoPagado | currency:'S/' }}</td>
                    <td data-label="Saldo" class="td whitespace-nowrap text-right font-semibold tabular-nums text-zinc-900">{{ f.reserva.saldo | currency:'S/' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <div class="empty"><app-icon name="check-circle" size="w-6 h-6" /><p>No hay saldos pendientes. Todo cobrado.</p></div> }
      </section>
    </div>
  `
})
export class ReportesComponent {
  store = inject(TourStore);

  periodos: { valor: Periodo; texto: string }[] = [
    { valor: 'mes', texto: 'Este mes' }, { valor: '3m', texto: '3 meses' }, { valor: '6m', texto: '6 meses' }, { valor: 'anio', texto: 'Este año' }
  ];
  periodo = signal<Periodo>('6m');
  desde = signal(this.inicio('6m'));
  hasta = signal(hoy());

  elegir(p: Periodo) {
    this.periodo.set(p);
    this.desde.set(this.inicio(p));
    this.hasta.set(hoy());
  }

  private inicio(p: Periodo): string {
    const d = new Date();
    if (p === 'mes') d.setDate(1);
    else if (p === '3m') { d.setDate(1); d.setMonth(d.getMonth() - 2); }
    else if (p === '6m') { d.setDate(1); d.setMonth(d.getMonth() - 5); }
    else if (p === 'anio') { d.setMonth(0, 1); }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private enRango(fecha: string | null | undefined) {
    const f = (fecha ?? '').slice(0, 10);
    return !!f && f >= this.desde() && f <= this.hasta();
  }

  private vendidas = computed(() => this.store.reservas().filter(r => r.estadoReserva !== 'ANULADA' && this.enRango(r.fechaReserva)));
  private cobros = computed(() => this.store.pagos().filter(p => p.estadoTransaccion === 'APROBADO' && this.enRango(p.fechaPago)));

  totales = computed(() => {
    const v = this.vendidas();
    const vendido = v.reduce((a, r) => a + r.montoTotal, 0);
    return {
      reservas: v.length, vendido, pasajeros: v.reduce((a, r) => a + r.numeroViajeros, 0),
      cobrado: this.cobros().reduce((a, p) => a + p.montoPen, 0), promedio: v.length ? vendido / v.length : 0
    };
  });

  porMes = computed<FilaGrupo[]>(() => {
    const mapa = new Map<string, FilaGrupo>();
    const fila = (clave: string) => {
      if (!mapa.has(clave)) {
        const [y, m] = clave.split('-').map(Number);
        const mes = new Date(y, m - 1, 1).toLocaleDateString('es-PE', { month: 'long' });
        const nombre = mes.charAt(0).toUpperCase() + mes.slice(1) + ' ' + y;
        mapa.set(clave, { clave, nombre, reservas: 0, pasajeros: 0, vendido: 0, cobrado: 0 });
      }
      return mapa.get(clave)!;
    };
    for (const r of this.vendidas()) { const f = fila(r.fechaReserva.slice(0, 7)); f.reservas++; f.pasajeros += r.numeroViajeros; f.vendido += r.montoTotal; }
    for (const p of this.cobros()) fila(p.fechaPago.slice(0, 7)).cobrado += p.montoPen;
    return [...mapa.values()].sort((a, b) => a.clave.localeCompare(b.clave));
  });
  maxMes = computed(() => Math.max(1, ...this.porMes().map(f => f.vendido)));

  private agrupar(clave: (r: Reserva) => { clave: string; nombre: string }) {
    const mapa = new Map<string, FilaGrupo>();
    for (const r of this.vendidas()) {
      const k = clave(r);
      const f = mapa.get(k.clave) ?? { clave: k.clave, nombre: k.nombre, reservas: 0, pasajeros: 0, vendido: 0, cobrado: 0 };
      f.reservas++; f.pasajeros += r.numeroViajeros; f.vendido += r.montoTotal; f.cobrado += r.montoPagado;
      mapa.set(k.clave, f);
    }
    return [...mapa.values()].sort((a, b) => b.vendido - a.vendido);
  }

  porPaquete = computed(() => this.agrupar(r => {
    const id = r.paqueteId ?? this.store.getSalida(r.salidaId)?.paqueteId ?? null;
    return { clave: String(id), nombre: this.store.getPaquete(id)?.nombre ?? 'Paquete eliminado' };
  }));

  porVendedor = computed(() => this.agrupar(r => r.canal === 'WEB' || !r.usuarioRegistra
    ? { clave: 'web', nombre: r.canal === 'WEB' ? 'Portal web (cliente)' : 'Sin registrar' }
    : { clave: r.usuarioRegistra, nombre: r.usuarioRegistra }));

  porCobrar = computed<FilaCobro[]>(() => this.store.reservas()
    .filter(r => r.estadoReserva !== 'ANULADA' && r.saldo > 0.005)
    .map(r => {
      const s = this.store.getSalida(r.salidaId);
      const salida = s?.fechaInicio ?? '';
      const dias = salida ? Math.round((new Date(salida + 'T00:00:00').getTime() - new Date(hoy() + 'T00:00:00').getTime()) / 86400000) : null;
      return { reserva: r, codigo: this.store.codigoReserva(r.reservaId), cliente: this.store.nombreCliente(r),
        paquete: this.store.getPaquete(s?.paqueteId)?.nombre ?? '', salida, dias };
    })
    .sort((a, b) => (a.salida || '9999').localeCompare(b.salida || '9999')));
  totalPorCobrar = computed(() => this.porCobrar().reduce((a, f) => a + f.reserva.saldo, 0));

  barra(valor: number, max: number) { return Math.max(2, Math.round(valor * 100 / max)); }

  porcentaje(valor: number) {
    const total = this.totales().vendido;
    return total ? (valor * 100 / total).toFixed(1).replace('.', ',') + ' %' : '—';
  }

  private sufijo() { return `${this.desde()}_a_${this.hasta()}`; }

  exportarMeses() {
    const cols: ColumnaCsv<FilaGrupo>[] = [
      { titulo: 'Mes', valor: f => f.clave }, { titulo: 'Reservas', valor: f => f.reservas }, { titulo: 'Pasajeros', valor: f => f.pasajeros },
      { titulo: 'Vendido (S/)', valor: f => f.vendido }, { titulo: 'Cobrado (S/)', valor: f => f.cobrado }
    ];
    descargarCsv(`ventas-por-mes_${this.sufijo()}`, cols, this.porMes());
  }

  exportarGrupo(nombre: string, titulo: string, filas: FilaGrupo[]) {
    const cols: ColumnaCsv<FilaGrupo>[] = [
      { titulo, valor: f => f.nombre }, { titulo: 'Reservas', valor: f => f.reservas }, { titulo: 'Pasajeros', valor: f => f.pasajeros },
      { titulo: 'Vendido (S/)', valor: f => f.vendido }, { titulo: 'Pagado de esas reservas (S/)', valor: f => f.cobrado }
    ];
    descargarCsv(`${nombre}_${this.sufijo()}`, cols, filas);
  }

  exportarCobros() {
    const cols: ColumnaCsv<FilaCobro>[] = [
      { titulo: 'Reserva', valor: f => f.codigo }, { titulo: 'Cliente', valor: f => f.cliente }, { titulo: 'Paquete', valor: f => f.paquete },
      { titulo: 'Salida', valor: f => f.salida }, { titulo: 'Días para la salida', valor: f => f.dias },
      { titulo: 'Total (S/)', valor: f => f.reserva.montoTotal }, { titulo: 'Pagado (S/)', valor: f => f.reserva.montoPagado },
      { titulo: 'Saldo (S/)', valor: f => f.reserva.saldo }
    ];
    descargarCsv(`cuentas-por-cobrar_${hoy()}`, cols, this.porCobrar());
  }
}
