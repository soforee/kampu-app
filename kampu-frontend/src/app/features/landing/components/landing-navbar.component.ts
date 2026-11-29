import { Component, Input, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { IconComponent } from '../../../shared/icon.component';
import { LogoComponent } from '../../../shared/logo.component';
import { I18nService, Idioma, MonedaService, MonedaVista, TraducirPipe } from '../../../core/services/i18n.service';
import { ClaveTexto } from '../../../core/i18n/textos';

@Component({
  selector: 'app-landing-navbar',
  standalone: true,
  imports: [RouterLink, IconComponent, LogoComponent, TraducirPipe],
  templateUrl: './landing-navbar.component.html',
  styleUrl: './landing-navbar.component.css'
})
export class LandingNavbarComponent {
  auth = inject(AuthService);

  solido = signal(false);
  menu = signal(false);

  private sobreOscuro = signal<boolean | null>(null);
  @Input() set fondoOscuro(v: boolean | null) { this.sobreOscuro.set(v); }
  vistaSolida = computed(() => this.menu() || (this.sobreOscuro() === null ? this.solido() : !this.sobreOscuro()));
  vistaOscura = computed(() => !this.vistaSolida() && this.solido());

  i18n = inject(I18nService);
  moneda = inject(MonedaService);
  idiomas: Idioma[] = ['es', 'en'];
  monedas: { valor: MonedaVista; texto: string }[] = [
    { valor: 'PEN', texto: 'S/ PEN' }, { valor: 'USD', texto: 'US$ USD' }, { valor: 'EUR', texto: '€ EUR' }
  ];

  links: { href: string; clave: ClaveTexto }[] = [
    { href: '#tours', clave: 'nav.destinos' },
    { href: '#nosotros', clave: 'nav.nosotros' },
    { href: '#como-funciona', clave: 'nav.como' },
    { href: '#galeria', clave: 'nav.galeria' }
  ];

  cambiarMoneda(e: Event) {
    this.moneda.cambiar((e.target as HTMLSelectElement).value as MonedaVista);
  }

  alHacerScroll() {
    this.solido.set(window.scrollY > 24);
  }

  alCambiarTamano() {
    if (window.innerWidth >= 1500) this.menu.set(false);
  }

  cerrarMenu() {
    this.menu.set(false);
  }
}
