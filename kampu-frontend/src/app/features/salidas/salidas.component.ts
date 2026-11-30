import { AuthService } from '../../core/services/auth.service';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TourStore } from '../../core/services/tour-store.service';
import { AlertService } from '../../core/services/alert.service';
import { RouterLink } from '@angular/router';
import { EstadoSalida, FormaReembolso, SalidaForm } from '../../core/models';
import { etiqueta, FORMAS_REEMBOLSO } from '../../core/utils/etiquetas';
import { addDays, cuando, diasHasta, hoy } from '../../core/utils/date.util';
import { BadgeComponent } from '../../shared/badge.component';
import { IconComponent } from '../../shared/icon.component';
import { filtrarEscritura, filtrarPegado, sinRueda } from '../../core/utils/filtro';
import { FormValidacion, V } from '../../core/utils/validacion';
import { ModalComponent } from '../../shared/modal.component';

import { PageHeaderComponent } from '../../shared/page-header.component';
import { PaginacionComponent } from '../../shared/paginacion.component';
@Component({
  selector: 'app-salidas',
  standalone: true,
  imports: [PaginacionComponent, PageHeaderComponent, FormsModule, DatePipe, RouterLink, BadgeComponent, IconComponent, ModalComponent],
  templateUrl: './salidas.component.html'
})
export class SalidasComponent {
  store = inject(TourStore);
  private alerts = inject(AlertService);
  editable = inject(AuthService).puede('GESTIONAR_CATALOGO');

  private transiciones: { [estado: string]: EstadoSalida[] } = {
    PROGRAMADA: ['PROGRAMADA', 'GARANTIZADA'],
    GARANTIZADA: ['GARANTIZADA', 'COMPLETADA']
  };
  estadoOriginal: EstadoSalida = 'PROGRAMADA';
  get estados(): EstadoSalida[] { return this.transiciones[this.estadoOriginal] ?? [this.estadoOriginal]; }
  hoy = hoy();
  filtros = [{ valor: '', texto: 'Todas' }, { valor: 'PROGRAMADA', texto: 'Programadas' }, { valor: 'GARANTIZADA', texto: 'Garantizadas' },
             { valor: 'COMPLETADA', texto: 'Completadas' }, { valor: 'CANCELADA', texto: 'Canceladas' }];
  filtro = signal('');
  abierto = signal(false);
  editId: number | null = null;
  form: SalidaForm = this.vacio();
  v = new FormValidacion(() => {
    const f = this.form;
    return {
      paquete: f.paqueteId ? null : 'Selecciona un paquete.',
      inicio: V.fecha(f.fechaInicio, 'La fecha de inicio')
        ?? (f.fechaInicio < this.hoy && f.fechaInicio !== this.fechaOriginal ? 'La fecha de inicio no puede ser anterior a hoy.' : null),
      cupos: V.entero(f.cuposMaximos, 'Los cupos máximos', 1, 999)
    };
  });

  private vacio(): SalidaForm {
    return { paqueteId: 0, fechaInicio: addDays(hoy(), 1), cuposMaximos: 10, guiaId: null, estado: 'PROGRAMADA' };
  }

  private fechaOriginal = '';
  ajustar = signal(false);
  tramosPaquete = signal<number | null>(null);

  get paqueteSel() { return this.store.getPaquete(this.form.paqueteId); }

  get noOpera(): boolean {
    const p = this.paqueteSel;
    if (!p || !this.form.fechaInicio) return false;
    const d = new Date(this.form.fechaInicio + 'T12:00:00').getDay();
    return p.diasOperacion.charAt((d + 6) % 7) !== '1';
  }

  elegirPaquete() {
    const p = this.paqueteSel;
    this.tramosPaquete.set(null);
    if (!p) return;
    if (!this.editId) this.form.cuposMaximos = p.cupoPorDefecto;
    this.store.tramos(p.paqueteId).subscribe({ next: t => { if (this.form.paqueteId === p.paqueteId) this.tramosPaquete.set(t.length); } });
  }

  get fechaFin(): string {
    const p = this.store.getPaquete(this.form.paqueteId);
    return p && this.form.fechaInicio ? addDays(this.form.fechaInicio, p.dias - 1) : '';
  }

  get faltanteActual(): string | null {
    return this.editId ? this.store.getSalida(this.editId)?.faltanteTransporte ?? null : null;
  }

  filas = computed(() => {
    const f = this.filtro();
    const abierta = (e: string) => e === 'PROGRAMADA' || e === 'GARANTIZADA';
    return this.store.salidas()
      .filter(s => !f || s.estado === f)
      .sort((a, b) => abierta(a.estado) !== abierta(b.estado) ? (abierta(a.estado) ? -1 : 1)
        : abierta(a.estado) ? a.fechaInicio.localeCompare(b.fechaInicio) : b.fechaInicio.localeCompare(a.fechaInicio))
      .map(s => ({
        salida: s,
        abierta: abierta(s.estado),
        cuando: this.textoCuando(s.fechaInicio, s.fechaFin),
        urgente: abierta(s.estado) && diasHasta(s.fechaInicio) <= 3 && (!s.guiaId || !!s.faltanteTransporte),
        paquete: this.store.getPaquete(s.paqueteId),
        guia: this.store.getGuia(s.guiaId),
        vendidos: s.cuposMaximos - s.cuposDisponibles,
        pct: Math.round((s.cuposMaximos - s.cuposDisponibles) * 100 / s.cuposMaximos)
      }));
  });

  pagina = signal(0);
  visibles = computed(() => {
    const filas = this.filas();
    const pagina = Math.min(this.pagina(), Math.max(0, Math.ceil(filas.length / 10) - 1));
    return filas.slice(pagina * 10, pagina * 10 + 10);
  });

  private textoCuando(inicio: string, fin: string): string {
    const i = diasHasta(inicio);
    const f = diasHasta(fin);
    if (i > 0) return 'Sale ' + cuando(i);
    if (f >= 0) return 'En curso';
    return 'Terminó ' + cuando(f);
  }

  nuevo() {
    this.editId = null;
    this.form = this.vacio();
    this.estadoOriginal = 'PROGRAMADA';
    this.fechaOriginal = '';
    this.ajustar.set(false);
    this.tramosPaquete.set(null);
    this.v.reiniciar();
    this.abierto.set(true);
  }

  etiqueta = etiqueta;

  editar(id: number) {
    const sal = this.store.getSalida(id)!;
    this.editId = sal.salidaId;
    this.estadoOriginal = sal.estado;
    this.fechaOriginal = sal.fechaInicio;
    this.form = {
      paqueteId: sal.paqueteId, fechaInicio: sal.fechaInicio, cuposMaximos: sal.cuposMaximos,
      guiaId: sal.guiaId ?? null, estado: sal.estado
    };
    this.ajustar.set(true);
    this.v.reiniciar();
    this.abierto.set(true);
  }

  guardar() {
    if (this.store.ocupado()) return;
    if (!this.v.valido()) { this.alerts.toast('Revisa los campos marcados en rojo', 'error'); return; }
    const editando = this.editId !== null;
    this.store.ocupado.set(true);
    this.store.guardarSalida(this.form, this.editId).subscribe({
      next: (s) => {
        this.store.resaltar('salida-' + s.salidaId);
        this.store.ocupado.set(false);
        this.store.cargarSalidas();
        this.abierto.set(false);
        this.alerts.toast(editando ? 'Salida actualizada' : 'Salida programada');
      },
      error: (err) => {
        this.store.ocupado.set(false);
        this.alerts.error(this.store.error(err));
      }
    });
  }

  async eliminar(id: number) {
    const s = this.store.getSalida(id);
    if (!s) return;
    const cobrado = this.store.reservas().some(r => r.salidaId === id && r.montoPagado > 0
      && (r.estadoReserva === 'PENDIENTE' || r.estadoReserva === 'CONFIRMADA'));
    const datos = await this.alerts.anulacion('Cancelar salida',
      'Se anularán sus reservas activas (con reembolso de lo cobrado) y se cancelarán sus traslados.',
      cobrado ? FORMAS_REEMBOLSO.map(f => [f, etiqueta(f)] as [string, string]) : null, 'Cancelar salida');
    if (!datos) return;
    this.store.cancelarSalida(id, datos.motivo, datos.formaReembolso as FormaReembolso | null).subscribe({
      next: () => {
        this.store.cargarSalidas();
        this.store.cargarReservas();
        this.store.cargarOperaciones();
        this.alerts.toast('Salida cancelada');
      },
      error: (err: unknown) => this.alerts.error(this.store.error(err))
    });
  }

  filtrar(evento: Event, tipo: string) { filtrarEscritura(evento, tipo); }
  pegar(evento: Event, tipo: string) { filtrarPegado(evento, tipo); }
  rueda(evento: Event) { sinRueda(evento); }
}
