import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ResenaPropia } from '../../core/models';
import { ResenaService } from '../../core/services/resena.service';
import { mensajeError } from '../../core/utils/api';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-opinion-viaje',
  standalone: true,
  imports: [FormsModule, IconComponent],
  template: `
    @if (estado(); as e) {
      @if (e.estado) {
        <section class="card mt-4 p-5" aria-label="Tu opinión">
          <h2 class="text-base font-semibold text-zinc-900">Tu opinión</h2>
          <p class="mt-2 text-amber-500" [attr.aria-label]="e.calificacion + ' de 5 estrellas'">
            @for (i of estrellas; track i) { <span aria-hidden="true">{{ i <= (e.calificacion ?? 0) ? '★' : '☆' }}</span> }
          </p>
          <p class="mt-2 text-sm text-zinc-700">{{ e.comentario }}</p>
          <p class="mt-3 text-xs text-zinc-600">
            {{ e.estado === 'APROBADA' ? 'Publicada en nuestra página. ¡Gracias!' : e.estado === 'RECHAZADA' ? 'No se publicará, pero la tendremos en cuenta. Gracias.' : 'La revisaremos antes de publicarla. ¡Gracias!' }}
          </p>
        </section>
      } @else if (e.puedeOpinar) {
        <section class="card mt-4 p-5" aria-label="Cuéntanos cómo te fue">
          <h2 class="text-base font-semibold text-zinc-900">¿Cómo te fue en tu viaje?</h2>
          <p class="mt-1 text-sm text-zinc-600">Tu opinión ayuda a otros viajeros a elegir.</p>
          <form class="mt-4 space-y-3" (ngSubmit)="enviar()" novalidate>
            <div role="radiogroup" aria-label="Calificación" class="flex gap-1">
              @for (i of estrellas; track i) {
                <button type="button" class="text-3xl leading-none transition-colors" role="radio" [attr.aria-checked]="calificacion() === i"
                        [attr.aria-label]="i + (i === 1 ? ' estrella' : ' estrellas')" [class.text-amber-500]="i <= calificacion()" [class.text-zinc-300]="i > calificacion()"
                        (click)="calificacion.set(i)">★</button>
              }
            </div>
            <div>
              <label class="label req" for="op-comentario">Comentario</label>
              <textarea id="op-comentario" name="comentario" class="field min-h-[96px]" maxlength="600" [(ngModel)]="comentario"
                        placeholder="¿Qué te gustó? ¿Qué podemos mejorar?"></textarea>
              <p class="hint">{{ comentario.trim().length }}/600. Si la publicamos, se verá tu primer nombre y la inicial de tu apellido.</p>
            </div>
            @if (error()) { <p class="alert-error" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn-dark" [disabled]="enviando()">
              <app-icon name="check" size="w-4 h-4" /> {{ enviando() ? 'Enviando…' : 'Enviar opinión' }}
            </button>
          </form>
        </section>
      }
    }
  `
})
export class OpinionViajeComponent implements OnChanges {
  @Input({ required: true }) reservaId!: number;
  private resenas = inject(ResenaService);
  estrellas = [1, 2, 3, 4, 5];
  estado = signal<ResenaPropia | null>(null);
  calificacion = signal(0);
  comentario = '';
  enviando = signal(false);
  error = signal('');

  ngOnChanges() {
    if (!this.reservaId) return;
    this.resenas.propia(this.reservaId).subscribe({ next: r => this.estado.set(r), error: () => this.estado.set(null) });
  }

  enviar() {
    this.error.set('');
    const texto = this.comentario.trim();
    if (this.calificacion() < 1) { this.error.set('Elige de 1 a 5 estrellas.'); return; }
    if (texto.length < 10) { this.error.set('Escribe al menos 10 caracteres.'); return; }
    this.enviando.set(true);
    this.resenas.opinar(this.reservaId, this.calificacion(), texto).subscribe({
      next: r => { this.estado.set(r); this.enviando.set(false); },
      error: err => { this.error.set(mensajeError(err)); this.enviando.set(false); }
    });
  }
}
