import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { CampoService } from '../core/services/campo.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-sin-senal',
  standalone: true,
  imports: [DatePipe, IconComponent],
  template: `
  @if (!campo.enLinea() || campo.pendientes().length || campo.erroresSync().length) {
    <div class="mb-4 space-y-2" data-testid="sin-senal">
      @if (!campo.enLinea()) {
        <div class="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          <app-icon name="alert" size="w-5 h-5" />
          <div><p class="font-semibold">Sin señal</p>
            <p>Ves lo último que se cargó@if (campo.datosDe()) { ({{ campo.datosDe() | date:'dd/MM HH:mm' }}) }. Lo que marques se guarda en el celular y se envía cuando vuelva la conexión.</p></div>
        </div>
      }
      @if (campo.pendientes().length) {
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-700">
          <span><app-icon name="refresh" size="w-4 h-4" /> {{ campo.pendientes().length }} cambio(s) por enviar</span>
          @if (campo.enLinea()) { <button type="button" class="btn-light btn-sm" [disabled]="campo.sincronizando()" (click)="campo.sincronizar()">{{ campo.sincronizando() ? 'Enviando…' : 'Enviar ahora' }}</button> }
        </div>
      }
      @for (e of campo.erroresSync(); track $index) {
        <div class="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>No se pudo guardar · {{ e }}</span>
          <button type="button" class="icon-btn" aria-label="Cerrar aviso" (click)="campo.erroresSync.set([])"><app-icon name="x" size="w-4 h-4" /></button>
        </div>
      }
    </div>
  }`
})
export class SinSenalComponent {
  campo = inject(CampoService);
}
