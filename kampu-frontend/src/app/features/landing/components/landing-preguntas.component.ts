import { TraducirPipe } from '../../../core/services/i18n.service';
import { ClaveTexto } from '../../../core/i18n/textos';
import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RevelarDirective } from '../../../shared/revelar.directive';

@Component({
  selector: 'app-landing-preguntas',
  standalone: true,
  imports: [TraducirPipe, RouterLink, RevelarDirective],
  styles: [`
    .pregunta { border-bottom: 1px solid var(--kp-border); }
    .pregunta summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.1rem 0;
      cursor: pointer; list-style: none; font-size: 1.05rem; font-weight: 600; color: var(--kp-text); }
    .pregunta summary::-webkit-details-marker { display: none; }
    .pregunta summary::after { content: '+'; flex-shrink: 0; display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 999px;
      border: 1px solid var(--kp-border); color: var(--kp-primary); font-size: 1.2rem; font-weight: 500; transition: transform .25s; }
    .pregunta[open] summary::after { transform: rotate(45deg); }
    .pregunta summary:focus-visible { outline: 2px solid var(--kp-accent); outline-offset: 4px; border-radius: 6px; }
    .respuesta { padding: 0 3rem 1.25rem 0; font-size: 15px; line-height: 1.7; color: var(--kp-muted); }
    .respuesta a { color: var(--kp-primary); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  `],
  template: `
    <section id="preguntas" class="pantalla" style="background: var(--kp-bg-alt)">
      <div class="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.6fr]">
        <div appRevelar data-entra style="--i: 0">
          <p class="diapo-num"><b>{{ numero }}</b><span>{{ 'faq.etiqueta' | t }}</span></p>
          <h2 class="diapo-titulo">{{ 'faq.titulo' | t }}</h2>
          <p class="mt-4 text-base" style="color: var(--kp-muted)">{{ 'faq.sub' | t }}</p>
        </div>
        <div data-entra style="--i: 1">
          @for (p of preguntas; track p.pregunta; let i = $index) {
            <details class="pregunta" [attr.open]="i === 0 ? '' : null">
              <summary>{{ p.pregunta | t }}</summary>
              <p class="respuesta">
                {{ p.respuesta | t }}
                @if (p.enlace) { <a [routerLink]="p.enlace.ruta">{{ p.enlace.texto | t }}</a>. }
              </p>
            </details>
          }
        </div>
      </div>
    </section>
  `
})
export class LandingPreguntasComponent {
  @Input() numero = '07';

  preguntas: { pregunta: ClaveTexto; respuesta: ClaveTexto; enlace?: { ruta: string; texto: ClaveTexto } }[] = [
    { pregunta: 'faq.1p', respuesta: 'faq.1' },
    { pregunta: 'faq.2p', respuesta: 'faq.2' },
    { pregunta: 'faq.3p', respuesta: 'faq.3' },
    { pregunta: 'faq.4p', respuesta: 'faq.4', enlace: { ruta: '/politicas/reembolsos', texto: 'faq.4link' } },
    { pregunta: 'faq.5p', respuesta: 'faq.5' },
    { pregunta: 'faq.6p', respuesta: 'faq.6' }
  ];
}
