import { TraducirPipe, I18nService } from '../../../core/services/i18n.service';
import { DatePipe } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { ResenaPublica } from '../../../core/models';
import { RevelarDirective } from '../../../shared/revelar.directive';

@Component({
  selector: 'app-landing-testimonios',
  standalone: true,
  imports: [TraducirPipe, DatePipe, RevelarDirective],
  template: `
    <section id="testimonios" class="pantalla bg-white">
      <div class="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div appRevelar data-entra style="--i: 0">
          <p class="diapo-num"><b>{{ numero }}</b><span>{{ 'sec.opiniones' | t }}</span></p>
          <h2 class="diapo-titulo">{{ 'op.titulo' | t }}</h2>
          <p class="mt-4 text-base" style="color: var(--kp-muted)">
            {{ (resenas.length === 1 ? 'op.resumen1' : 'op.resumenN') | t: { prom: promedio(), n: resenas.length } }}
            @if (i18n.idioma() !== 'es') { {{ 'op.idioma' | t }} }
          </p>
        </div>
        <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-entra style="--i: 1">
          @for (r of resenas; track r.resenaId) {
            <figure class="flex flex-col rounded-[20px] border p-6" style="border-color: var(--kp-border); background: var(--kp-bg-alt)">
              <p class="text-lg tracking-wider text-amber-500" [attr.aria-label]="'op.estrellas' | t: { n: r.calificacion }">
                @for (i of [1, 2, 3, 4, 5]; track i) { <span aria-hidden="true">{{ i <= r.calificacion ? '★' : '☆' }}</span> }
              </p>
              <blockquote class="mt-3 flex-1 text-[15px] leading-relaxed" style="color: var(--kp-text)">“{{ r.comentario }}”</blockquote>
              <figcaption class="mt-5 border-t pt-4 text-sm" style="border-color: var(--kp-border)">
                <span class="font-semibold" style="color: var(--kp-text)">{{ r.nombre }}</span>
                <span class="block" style="color: var(--kp-muted)">{{ r.paquete }}@if (r.fechaViaje) { · {{ r.fechaViaje | date:'MMMM yyyy':undefined:i18n.locale() }} }</span>
              </figcaption>
            </figure>
          }
        </div>
      </div>
    </section>
  `
})
export class LandingTestimoniosComponent {
  @Input({ required: true }) resenas: ResenaPublica[] = [];
  @Input() numero = '07';

  i18n = inject(I18nService);

  promedio() {
    const suma = this.resenas.reduce((a, r) => a + r.calificacion, 0);
    const valor = (suma / Math.max(1, this.resenas.length)).toFixed(1);
    return this.i18n.idioma() === 'en' ? valor : valor.replace('.', ',');
  }
}
