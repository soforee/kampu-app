import { hoy } from '../../core/utils/date.util';
import { Orden } from '../../core/utils/orden';
import { descargarCsv } from '../../core/utils/csv';
import { AuthService } from '../../core/services/auth.service';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TourStore } from '../../core/services/tour-store.service';
import { BadgeComponent } from '../../shared/badge.component';
import { IconComponent } from '../../shared/icon.component';

import { PageHeaderComponent } from '../../shared/page-header.component';
import { BuscadorComponent } from '../../shared/buscador.component';
import { PaginacionComponent } from '../../shared/paginacion.component';
@Component({
  selector: 'app-reservas',
  standalone: true,
  imports: [PaginacionComponent, BuscadorComponent, PageHeaderComponent, RouterLink, CurrencyPipe, DatePipe, BadgeComponent, IconComponent],
  templateUrl: './reservas.component.html'
})
export class ReservasComponent {
  store = inject(TourStore);
  private route = inject(ActivatedRoute);
  gestiona = inject(AuthService).puede('GESTIONAR_RESERVAS');

  texto = signal('');
  estado = signal('');
  estados = [
    { valor: '', texto: 'Todas' }, { valor: 'PENDIENTE', texto: 'Pendientes' },
    { valor: 'CONFIRMADA', texto: 'Confirmadas' }, { valor: 'COMPLETADA', texto: 'Completadas' }, { valor: 'ANULADA', texto: 'Anuladas' }
  ];

  constructor() {
    const q = this.route.snapshot.queryParamMap.get('q');
    if (q) this.texto.set(q);
  }

  filas = computed(() => {
    const t = this.texto().toLowerCase().trim();
    const e = this.estado();
    return this.store.reservas()
      .map(r => {
        const salida = this.store.getSalida(r.salidaId);
        return {
          reserva: r, salida,
          codigo: this.store.codigoReserva(r.reservaId),
          cliente: this.store.nombreCliente(r),
          cuentaWeb: !!this.store.getCliente(r.clienteId)?.cuentaWeb,
          paquete: this.store.getPaquete(salida?.paqueteId),
          saldo: this.store.saldo(r)
        };
      })
      .filter(f => !e || f.reserva.estadoReserva === e)
      .filter(f => !t || f.codigo.toLowerCase().includes(t)
        || f.cliente.toLowerCase().includes(t)
        || (f.paquete?.nombre.toLowerCase().includes(t) ?? false))
      .sort((a, b) => b.reserva.reservaId - a.reserva.reservaId);
  });
  orden = new Orden<'codigo' | 'cliente' | 'salida' | 'viajeros' | 'total' | 'saldo' | 'estado'>();
  ordenadas = computed(() => this.orden.aplicar(this.filas(), {
    codigo: f => f.reserva.reservaId, cliente: f => f.cliente, salida: f => f.salida?.fechaInicio,
    viajeros: f => f.reserva.numeroViajeros, total: f => f.reserva.montoTotal, saldo: f => f.saldo, estado: f => f.reserva.estadoReserva
  }));
  ordenar(col: Parameters<typeof this.orden.alternar>[0]) { this.orden.alternar(col); this.pagina.set(0); }

  exportar() {
    descargarCsv(`reservas_${hoy()}`, [
      { titulo: 'Código', valor: f => f.codigo }, { titulo: 'Fecha de reserva', valor: f => f.reserva.fechaReserva.slice(0, 10) },
      { titulo: 'Cliente', valor: f => f.cliente }, { titulo: 'Paquete', valor: f => f.paquete?.nombre },
      { titulo: 'Fecha de salida', valor: f => f.salida?.fechaInicio }, { titulo: 'Viajeros', valor: f => f.reserva.numeroViajeros },
      { titulo: 'Canal', valor: f => f.reserva.canal }, { titulo: 'Registró', valor: f => f.reserva.usuarioRegistra ?? '' },
      { titulo: 'Total (S/)', valor: f => f.reserva.montoTotal }, { titulo: 'Pagado (S/)', valor: f => f.reserva.montoPagado },
      { titulo: 'Saldo (S/)', valor: f => f.saldo }, { titulo: 'Estado', valor: f => f.reserva.estadoReserva },
      { titulo: 'Estado de pago', valor: f => f.reserva.estadoPago }
    ], this.ordenadas());
  }

  pagina = signal(0);
  visibles = computed(() => {
    const filas = this.ordenadas();
    const pagina = Math.min(this.pagina(), Math.max(0, Math.ceil(filas.length / 10) - 1));
    return filas.slice(pagina * 10, pagina * 10 + 10);
  });
}
