import { ClaveTexto } from '../../../core/i18n/textos';
import { TraducirPipe, I18nService } from '../../../core/services/i18n.service';
import { Component, Input, OnChanges, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { IconComponent } from '../../../shared/icon.component';
import { RevelarDirective } from '../../../shared/revelar.directive';
import { Contacto, NOMBRE_MEDIO_PAGO } from '../landing.models';

@Component({
  selector: 'app-landing-cta',
  standalone: true,
  imports: [TraducirPipe, RouterLink, IconComponent, RevelarDirective],
  templateUrl: './landing-cta.component.html'
})
export class LandingCtaComponent implements OnChanges {
  @Input() whatsapp = '';
  @Input() contacto: Contacto | null = null;
  @Input() numero = '08';
  auth = inject(AuthService);
  private sanitizer = inject(DomSanitizer);
  mapa: SafeResourceUrl | null = null;
  enlaceMapa = '';

  ngOnChanges() {
    const lat = Number(this.contacto?.latitud);
    const lng = Number(this.contacto?.longitud);
    if (!this.contacto?.latitud || !this.contacto?.longitud || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      this.mapa = null;
      return;
    }
    const caja = [lng - 0.006, lat - 0.004, lng + 0.006, lat + 0.004].map(n => n.toFixed(6)).join(',');
    this.mapa = this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.openstreetmap.org/export/embed.html?bbox=${caja}&layer=mapnik&marker=${lat.toFixed(6)},${lng.toFixed(6)}`);
    this.enlaceMapa = `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=17/${lat.toFixed(6)}/${lng.toFixed(6)}`;
  }

  private i18n = inject(I18nService);

  horario(): string {
    return this.i18n.idioma() === 'en' && this.contacto?.horarioEn ? this.contacto.horarioEn : this.contacto?.horario ?? '';
  }

  medios(): string[] {
    return (this.contacto?.mediosPago ?? []).map(m => NOMBRE_MEDIO_PAGO[m] ? this.i18n.t(('medio.' + m) as ClaveTexto) : m);
  }
}
