import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RevelarDirective } from '../../../shared/revelar.directive';

@Component({
  selector: 'app-landing-preguntas',
  standalone: true,
  imports: [RouterLink, RevelarDirective],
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
          <p class="diapo-num"><b>{{ numero }}</b><span>Preguntas</span></p>
          <h2 class="diapo-titulo">Preguntas frecuentes.</h2>
          <p class="mt-4 text-base" style="color: var(--kp-muted)">¿No encuentras tu respuesta? Escríbenos y te ayudamos.</p>
        </div>
        <div data-entra style="--i: 1">
          @for (p of preguntas; track p.pregunta; let i = $index) {
            <details class="pregunta" [attr.open]="i === 0 ? '' : null">
              <summary>{{ p.pregunta }}</summary>
              <p class="respuesta">
                {{ p.respuesta }}
                @if (p.enlace) { <a [routerLink]="p.enlace.ruta">{{ p.enlace.texto }}</a>. }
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

  preguntas: { pregunta: string; respuesta: string; enlace?: { ruta: string; texto: string } }[] = [
    {
      pregunta: '¿Qué incluye cada paquete?',
      respuesta: 'Cada paquete detalla lo que incluye en su ficha: traslados, guía, entradas y hospedaje cuando corresponde. Al cotizar puedes sumar servicios adicionales y ver el precio final antes de reservar.'
    },
    {
      pregunta: '¿Necesito crear una cuenta para reservar?',
      respuesta: 'No. Puedes cotizar sin cuenta y seguir tu cotización con su código y clave. Con una cuenta ves todos tus viajes, pagos y pasajeros en un solo lugar.'
    },
    {
      pregunta: '¿Cómo pago mi reserva?',
      respuesta: 'Pagas por los medios que figuran en esta página (por ejemplo Yape, Plin o transferencia) e informas el pago con su número de operación desde tu cuenta. Lo validamos y tu reserva se actualiza.'
    },
    {
      pregunta: '¿Puedo cancelar mi reserva?',
      respuesta: 'Sí. Si aún no pagaste, la anulas al instante desde tu cuenta. Si ya pagaste, envías una solicitud de anulación y la revisamos según nuestra política de cancelaciones y reembolsos. Si nosotros cancelamos una salida, te devolvemos lo pagado.',
      enlace: { ruta: '/politicas/reembolsos', texto: 'Ver la política de reembolsos' }
    },
    {
      pregunta: '¿Dónde y a qué hora me recogen?',
      respuesta: 'La agencia asigna tu punto de recojo (por defecto, nuestra oficina) y la hora en que pasa la movilidad. Lo ves en el detalle de tu viaje, dentro de tu cuenta.'
    },
    {
      pregunta: '¿Qué debo llevar?',
      respuesta: 'Tu documento de identidad (DNI, carné de extranjería o pasaporte), ropa cómoda según el clima del destino, protector solar, repelente y agua. Si un tour necesita algo especial, lo indicamos en su descripción.'
    }
  ];
}
