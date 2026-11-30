import { Component, inject, signal } from '@angular/core';
import { MisAsignaciones } from '../../core/models';
import { CampoService } from '../../core/services/campo.service';
import { mensajeError } from '../../core/utils/api';
import { SinSenalComponent } from '../../shared/sin-senal.component';
import { PanelConductorComponent } from './panel-conductor.component';
import { PanelGuiaComponent } from './panel-guia.component';

@Component({
  selector: 'app-mis-asignaciones',
  standalone: true,
  imports: [SinSenalComponent, PanelConductorComponent, PanelGuiaComponent],
  template: `
  <div class="mx-auto mb-4 max-w-2xl">
    <h1 class="text-2xl font-semibold text-zinc-900">{{ saludo() }}@if (datos(); as d) {, {{ d.persona.nombreCompleto.split(' ')[0] }}}</h1>
    @if (datos(); as d) { <p class="text-sm text-zinc-500">{{ d.rol === 'GUIA' ? 'Tus tours' : 'Tus traslados' }} · {{ d.persona.cargo }}@if (d.persona.proveedor) { · {{ d.persona.proveedor }} }</p> }
  </div>
  <div class="mx-auto max-w-2xl"><app-sin-senal /></div>

  @if (error()) { <div class="card mx-auto max-w-2xl p-6 text-sm text-rose-700">{{ error() }}</div> }
  @else if (!datos()) { <div class="card mx-auto h-40 max-w-2xl animate-pulse bg-zinc-100"></div> }
  @else { @if (datos(); as d) {
    @if (d.rol === 'GUIA') { <app-panel-guia [datos]="d" [agencia]="agencia()" (cambio)="datos.set($event)" /> }
    @else { <app-panel-conductor [datos]="d" [agencia]="agencia()" (cambio)="datos.set($event)" /> }
  } }`
})
export class MisAsignacionesComponent {
  private campo = inject(CampoService);
  datos = signal<MisAsignaciones | null>(null);
  error = signal('');
  agencia = signal('');

  constructor() {
    this.campo.resumen().subscribe({ next: d => this.datos.set(d), error: e => this.error.set(mensajeError(e)) });
    this.campo.contacto().subscribe({ next: c => this.agencia.set(c.telefono ?? ''), error: () => undefined });
  }

  saludo() {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  }
}
