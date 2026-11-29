import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { EstadoResena, ResenaModeracion } from '../../core/models';
import { AlertService } from '../../core/services/alert.service';
import { ResenaService } from '../../core/services/resena.service';
import { mensajeError } from '../../core/utils/api';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-resenas',
  standalone: true,
  imports: [DatePipe, IconComponent, PageHeaderComponent],
  template: `
    <app-page-header titulo="Reseñas" subtitulo="Opiniones de clientes al terminar su viaje. Solo las aprobadas se publican en la página principal." />

    <div class="toolbar" role="tablist" aria-label="Filtrar por estado">
      @for (f of filtros; track f.valor) {
        <button type="button" role="tab" class="btn-sm" [class.btn-dark]="estado() === f.valor" [class.btn-light]="estado() !== f.valor"
                [attr.aria-selected]="estado() === f.valor" (click)="cambiar(f.valor)">{{ f.texto }}</button>
      }
    </div>

    @if (cargando()) {
      <p class="text-sm text-zinc-600">Cargando…</p>
    } @else if (error()) {
      <p class="alert-error" role="alert">{{ error() }}</p>
    } @else if (filas().length === 0) {
      <div class="card empty"><app-icon name="sparkles" size="w-8 h-8" /><p>No hay reseñas {{ estado() ? 'en este estado' : 'todavía' }}.</p></div>
    } @else {
      <div class="grid gap-4 lg:grid-cols-2">
        @for (r of filas(); track r.resenaId) {
          <article class="card p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="font-semibold text-zinc-900">{{ r.cliente }}</p>
                <p class="text-xs text-zinc-600">{{ r.email }} · {{ r.paquete }} · reserva #{{ r.reservaId }}</p>
              </div>
              <span class="chip" [class.!bg-emerald-50]="r.estado === 'APROBADA'" [class.!text-emerald-700]="r.estado === 'APROBADA'"
                    [class.!bg-rose-50]="r.estado === 'RECHAZADA'" [class.!text-rose-700]="r.estado === 'RECHAZADA'">{{ texto(r.estado) }}</span>
            </div>
            <p class="mt-3 text-amber-500" [attr.aria-label]="r.calificacion + ' de 5 estrellas'">
              @for (i of [1, 2, 3, 4, 5]; track i) { <span aria-hidden="true">{{ i <= r.calificacion ? '★' : '☆' }}</span> }
            </p>
            <p class="mt-2 whitespace-pre-line text-sm text-zinc-700">{{ r.comentario }}</p>
            <p class="mt-3 text-xs text-zinc-600">
              Enviada el {{ r.fechaCreacion | date:'dd/MM/yyyy HH:mm' }}
              @if (r.fechaModeracion) { · revisada por {{ r.moderadoPor }} el {{ r.fechaModeracion | date:'dd/MM/yyyy' }} }
            </p>
            <div class="mt-4 flex flex-wrap gap-2">
              @if (r.estado !== 'APROBADA') {
                <button type="button" class="btn-dark btn-sm" [disabled]="ocupado() === r.resenaId" (click)="moderar(r, 'APROBADA')"><app-icon name="check" size="w-4 h-4" /> Aprobar y publicar</button>
              }
              @if (r.estado !== 'RECHAZADA') {
                <button type="button" class="btn-danger btn-sm" [disabled]="ocupado() === r.resenaId" (click)="moderar(r, 'RECHAZADA')"><app-icon name="x" size="w-4 h-4" /> {{ r.estado === 'APROBADA' ? 'Retirar' : 'Rechazar' }}</button>
              }
            </div>
          </article>
        }
      </div>
    }
  `
})
export class ResenasComponent {
  private api = inject(ResenaService);
  private alerts = inject(AlertService);

  filtros: { valor: EstadoResena | ''; texto: string }[] = [
    { valor: 'PENDIENTE', texto: 'Por revisar' }, { valor: 'APROBADA', texto: 'Publicadas' },
    { valor: 'RECHAZADA', texto: 'Rechazadas' }, { valor: '', texto: 'Todas' }
  ];
  estado = signal<EstadoResena | ''>('PENDIENTE');
  filas = signal<ResenaModeracion[]>([]);
  cargando = signal(false);
  error = signal('');
  ocupado = signal<number | null>(null);

  constructor() { this.cargar(); }

  texto(e: EstadoResena) { return e === 'APROBADA' ? 'Publicada' : e === 'RECHAZADA' ? 'Rechazada' : 'Por revisar'; }

  cambiar(e: EstadoResena | '') { this.estado.set(e); this.cargar(); }

  cargar() {
    this.cargando.set(true);
    this.error.set('');
    this.api.paraModerar(this.estado()).subscribe({
      next: f => { this.filas.set(f); this.cargando.set(false); },
      error: err => { this.error.set(mensajeError(err)); this.cargando.set(false); }
    });
  }

  moderar(r: ResenaModeracion, estado: EstadoResena) {
    this.ocupado.set(r.resenaId);
    this.api.moderar(r.resenaId, estado).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.alerts.toast(estado === 'APROBADA' ? 'Reseña publicada' : 'Reseña retirada de la página');
        this.cargar();
      },
      error: err => { this.ocupado.set(null); this.alerts.error(mensajeError(err)); }
    });
  }
}
