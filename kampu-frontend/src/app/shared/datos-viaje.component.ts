import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatosViaje } from '../core/models';
import { FormValidacion, V } from '../core/utils/validacion';
import { IconComponent } from './icon.component';
import { ModalComponent } from './modal.component';

@Component({
  selector: 'app-datos-viaje',
  standalone: true,
  imports: [FormsModule, IconComponent, ModalComponent],
  template: `
  <app-modal icono="users" titulo="Datos para el viaje" [subtitulo]="nombre" (cerrar)="cerrar.emit()">
    <div class="space-y-4">
      <p class="text-xs text-zinc-500">Los ven el guía y el conductor para el recojo y para cuidar al pasajero. Todo es opcional.</p>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="label" for="dv-tel">Teléfono del pasajero</label>
          <input id="dv-tel" class="field" maxlength="20" inputmode="tel" [(ngModel)]="d.telefono" (blur)="v.tocar('telefono')" [class.field-invalid]="v.error('telefono')" placeholder="+51 987 654 321">
          @if (v.error('telefono'); as e) { <p class="field-error">{{ e }}</p> }</div>
        <div><label class="label" for="dv-idioma">Idioma</label>
          <input id="dv-idioma" class="field" maxlength="30" [(ngModel)]="d.idioma" list="dv-idiomas" placeholder="Español">
          <datalist id="dv-idiomas"><option value="Español"></option><option value="Inglés"></option><option value="Portugués"></option><option value="Francés"></option><option value="Alemán"></option></datalist></div>
      </div>
      <div><label class="label" for="dv-restr">Alergias, dieta o salud</label>
        <textarea id="dv-restr" class="field" rows="2" maxlength="300" [(ngModel)]="d.restricciones" placeholder="Ej. alergia al maní, vegetariano, asma"></textarea></div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div><label class="label" for="dv-cont">Contacto de emergencia</label>
          <input id="dv-cont" class="field" maxlength="100" [(ngModel)]="d.contactoEmergencia" (blur)="v.tocar('contacto')" [class.field-invalid]="v.error('contacto')" placeholder="Nombre y parentesco">
          @if (v.error('contacto'); as e) { <p class="field-error">{{ e }}</p> }</div>
        <div><label class="label" for="dv-tel-e">Teléfono de emergencia</label>
          <input id="dv-tel-e" class="field" maxlength="20" inputmode="tel" [(ngModel)]="d.telefonoEmergencia" (blur)="v.tocar('telefonoEmergencia')" [class.field-invalid]="v.error('telefonoEmergencia')">
          @if (v.error('telefonoEmergencia'); as e) { <p class="field-error">{{ e }}</p> }</div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn-light" (click)="cerrar.emit()">Cancelar</button>
        <button type="button" class="btn-brand" [disabled]="ocupado" (click)="enviar()"><app-icon name="check" size="w-4 h-4" /> Guardar</button>
      </div>
    </div>
  </app-modal>`
})
export class DatosViajeComponent implements OnInit {
  @Input() nombre = '';
  @Input() valor: Partial<DatosViaje> | null = null;
  @Input() ocupado = false;
  @Output() guardar = new EventEmitter<DatosViaje>();
  @Output() cerrar = new EventEmitter<void>();
  d = { telefono: '', idioma: '', restricciones: '', contactoEmergencia: '', telefonoEmergencia: '' };
  v = new FormValidacion(() => ({
    telefono: V.telefono(this.d.telefono),
    telefonoEmergencia: V.telefono(this.d.telefonoEmergencia),
    contacto: !!this.d.contactoEmergencia.trim() !== !!this.d.telefonoEmergencia.trim() ? 'Indica el nombre y el teléfono del contacto juntos.' : null
  }));

  ngOnInit() {
    const x = this.valor ?? {};
    this.d = { telefono: x.telefono ?? '', idioma: x.idioma ?? '', restricciones: x.restricciones ?? '',
      contactoEmergencia: x.contactoEmergencia ?? '', telefonoEmergencia: x.telefonoEmergencia ?? '' };
  }

  enviar() {
    if (!this.v.valido()) return;
    const limpio = (s: string) => s.trim() || null;
    this.guardar.emit({ telefono: limpio(this.d.telefono), idioma: limpio(this.d.idioma), restricciones: limpio(this.d.restricciones),
      contactoEmergencia: limpio(this.d.contactoEmergencia), telefonoEmergencia: limpio(this.d.telefonoEmergencia) });
  }
}
