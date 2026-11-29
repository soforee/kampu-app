import { ClaveTexto } from '../../../core/i18n/textos';
import { TraducirPipe } from '../../../core/services/i18n.service';
import { Component } from '@angular/core';
import { IconComponent } from '../../../shared/icon.component';
import { RevelarDirective } from '../../../shared/revelar.directive';

@Component({
  selector: 'app-landing-pasos',
  standalone: true,
  imports: [TraducirPipe, IconComponent, RevelarDirective],
  templateUrl: './landing-pasos.component.html',
  styleUrl: './landing-pasos.component.css'
})
export class LandingPasosComponent {
  pasos: { icono: string; titulo: ClaveTexto; texto: ClaveTexto }[] = [
    { icono: 'compass', titulo: 'pasos.1t', texto: 'pasos.1' },
    { icono: 'ticket', titulo: 'pasos.2t', texto: 'pasos.2' },
    { icono: 'card', titulo: 'pasos.3t', texto: 'pasos.3' },
    { icono: 'check-circle', titulo: 'pasos.4t', texto: 'pasos.4' }
  ];
}
