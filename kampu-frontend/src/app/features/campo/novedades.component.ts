import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Incidencia } from '../../core/models';
import { AlertService } from '../../core/services/alert.service';
import { CampoService } from '../../core/services/campo.service';
import { mensajeError } from '../../core/utils/api';
import { etiqueta } from '../../core/utils/etiquetas';
import { BadgeComponent } from '../../shared/badge.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-mis-novedades',
  standalone: true,
  imports: [DatePipe, BadgeComponent, PageHeaderComponent],
  template: `
  <div class="mx-auto max-w-2xl">
    <app-page-header titulo="Mis novedades" subtitulo="Lo que reportaste y lo que respondió la agencia. Para reportar una nueva, usa el botón de alerta dentro del traslado o del tour." />
    @for (i of lista(); track i.incidenciaId) {
      <article class="card mb-3 p-4">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div><p class="font-medium text-zinc-900">{{ etiqueta(i.tipo) }}@if (i.codigoOperacion) { · {{ i.codigoOperacion }} } @else if (i.salida) { · {{ i.salida }} }</p>
            <p class="text-xs text-zinc-500">{{ i.fechaReporte | date:'dd/MM/yyyy HH:mm' }}</p></div>
          <app-badge [estado]="i.estado" />
        </div>
        <p class="mt-2 text-sm text-zinc-700">{{ i.descripcion }}</p>
        @if (i.respuesta) { <p class="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-900"><b>Agencia:</b> {{ i.respuesta }}</p> }
      </article>
    } @empty { <div class="card p-6 text-sm text-zinc-500">{{ cargado() ? 'Aún no reportaste novedades.' : 'Cargando…' }}</div> }
  </div>`
})
export class MisNovedadesComponent {
  private campo = inject(CampoService);
  private alerts = inject(AlertService);
  etiqueta = etiqueta;
  lista = signal<Incidencia[]>([]);
  cargado = signal(false);

  constructor() {
    this.campo.misIncidencias().subscribe({
      next: l => { this.lista.set(l); this.cargado.set(true); },
      error: e => { this.cargado.set(true); this.alerts.error(mensajeError(e)); }
    });
  }
}
