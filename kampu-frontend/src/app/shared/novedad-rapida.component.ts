import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TipoIncidencia } from '../core/models';
import { IconComponent } from './icon.component';
import { ModalComponent } from './modal.component';

export interface OpcionNovedad { tipo: TipoIncidencia; texto: string; detalle: string; icono: string; peligro?: boolean }

@Component({
  selector: 'app-novedad-rapida',
  standalone: true,
  imports: [FormsModule, IconComponent, ModalComponent],
  template: `
  <app-modal icono="alert" titulo="Reportar novedad" [subtitulo]="contexto" (cerrar)="cerrar.emit()">
    <div class="space-y-4">
      <div class="grid grid-cols-2 gap-2">
        @for (o of opciones; track o.tipo) {
          <button type="button" class="flex min-h-[72px] flex-col items-start justify-center gap-1 rounded-xl border-2 px-3 py-2 text-left text-sm font-medium"
                  [class]="o.peligro ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-zinc-200 bg-white text-zinc-800 active:bg-zinc-50'"
                  [disabled]="enviando" (click)="elegir(o)" [attr.data-testid]="'novedad-' + o.tipo">
            <app-icon [name]="o.icono" size="w-5 h-5" />{{ o.texto }}
          </button>
        }
      </div>
      <div>
        <label class="label" for="nov-nota">Detalle <span class="opt">Opcional · se envía con el botón que toques</span></label>
        <textarea id="nov-nota" class="field" rows="2" maxlength="300" [(ngModel)]="nota" placeholder="Ej. llegamos 20 min tarde por un derrumbe"></textarea>
      </div>
      <p class="hint">La agencia recibe el aviso al instante y te responde en la campana.</p>
    </div>
  </app-modal>`
})
export class NovedadRapidaComponent {
  @Input() opciones: OpcionNovedad[] = [];
  @Input() contexto = '';
  @Input() enviando = false;
  @Output() enviar = new EventEmitter<{ tipo: TipoIncidencia; descripcion: string }>();
  @Output() cerrar = new EventEmitter<void>();
  nota = '';

  elegir(o: OpcionNovedad) {
    const extra = this.nota.trim();
    this.enviar.emit({ tipo: o.tipo, descripcion: extra ? `${o.detalle}: ${extra}` : o.detalle });
  }
}
