import { ClaveTexto } from '../../../core/i18n/textos';
import { TraducirPipe } from '../../../core/services/i18n.service';
import { Component } from '@angular/core';
import { IconComponent } from '../../../shared/icon.component';
import { RevelarDirective } from '../../../shared/revelar.directive';
import { FOTOS_DESTINOS } from '../landing.models';

@Component({
  selector: 'app-landing-beneficios',
  standalone: true,
  imports: [TraducirPipe, IconComponent, RevelarDirective],
  templateUrl: './landing-beneficios.component.html',
  styleUrl: './landing-beneficios.component.css'
})
export class LandingBeneficiosComponent {
  foto = FOTOS_DESTINOS.find(f => f.clave === 'paracas') ?? FOTOS_DESTINOS[0];
  beneficios: { icono: string; titulo: ClaveTexto; texto: ClaveTexto }[] = [
    { icono: 'calendar', titulo: 'ben.1t', texto: 'ben.1' },
    { icono: 'lock', titulo: 'ben.2t', texto: 'ben.2' },
    { icono: 'users', titulo: 'ben.3t', texto: 'ben.3' },
    { icono: 'chart', titulo: 'ben.4t', texto: 'ben.4' }
  ];
}
