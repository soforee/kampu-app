import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { UsuarioSistema } from '../../core/models';
import { AlertService } from '../../core/services/alert.service';
import { AuthService } from '../../core/services/auth.service';
import { API, mensajeError } from '../../core/utils/api';
import { etiqueta } from '../../core/utils/etiquetas';
import { BadgeComponent } from '../../shared/badge.component';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [FormsModule, DatePipe, IconComponent, BadgeComponent, PageHeaderComponent],
  template: `
    <app-page-header titulo="Mi perfil" subtitulo="Tus datos de acceso al sistema." />

    <div class="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <section class="card overflow-hidden">
        <div class="card-header"><h2 class="card-title">Datos de la cuenta</h2></div>
        @if (perfil(); as p) {
          <div class="flex items-center gap-4 px-5 pt-5">
            <span class="grid h-14 w-14 place-items-center rounded-full bg-brand-600 text-lg font-semibold text-white">{{ iniciales(p.nombreCompleto || p.username) }}</span>
            <div class="min-w-0">
              <p class="truncate text-lg font-semibold text-zinc-900">{{ p.nombreCompleto || p.username }}</p>
              <p class="text-sm text-zinc-600">{{ etiqueta(p.rol) }}</p>
            </div>
          </div>
          <dl class="grid gap-4 px-5 py-5 text-sm sm:grid-cols-2">
            <div><dt class="text-zinc-600">Usuario</dt><dd class="mt-0.5 font-medium text-zinc-900">{{ p.username }}</dd></div>
            <div><dt class="text-zinc-600">Correo</dt><dd class="mt-0.5 break-all font-medium text-zinc-900">{{ p.email || '—' }}</dd></div>
            <div><dt class="text-zinc-600">Estado</dt><dd class="mt-1"><app-badge [estado]="p.estado" /></dd></div>
            <div><dt class="text-zinc-600">Último acceso</dt><dd class="mt-0.5 font-medium text-zinc-900">{{ p.ultimoAcceso ? (p.ultimoAcceso | date:'dd/MM/yyyy HH:mm') : '—' }}</dd></div>
            @if (p.personalNombre) {
              <div class="sm:col-span-2"><dt class="text-zinc-600">Ficha de personal</dt><dd class="mt-0.5 font-medium text-zinc-900">{{ p.personalNombre }}</dd></div>
            }
          </dl>
          <p class="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-600">Para cambiar tu nombre, correo o rol, pídeselo a un administrador.</p>
        } @else if (errorPerfil()) {
          <p class="alert-error m-5" role="alert">{{ errorPerfil() }}</p>
        } @else {
          <p class="px-5 py-6 text-sm text-zinc-600">Cargando…</p>
        }
      </section>

      <section id="clave" class="card overflow-hidden">
        <div class="card-header"><h2 class="card-title">Cambiar contraseña</h2></div>
        <form class="space-y-4 px-5 py-5" (ngSubmit)="cambiar()" novalidate>
          <div>
            <label class="label req" for="cl-actual">Contraseña actual</label>
            <input id="cl-actual" name="actual" class="field" [type]="ver() ? 'text' : 'password'" autocomplete="current-password" [(ngModel)]="actual" maxlength="64">
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label req" for="cl-nueva">Nueva contraseña</label>
              <input id="cl-nueva" name="nueva" class="field" [type]="ver() ? 'text' : 'password'" autocomplete="new-password" [(ngModel)]="nueva" maxlength="64">
              <p class="hint">Mínimo 8 caracteres.</p>
            </div>
            <div>
              <label class="label req" for="cl-conf">Repite la nueva</label>
              <input id="cl-conf" name="conf" class="field" [type]="ver() ? 'text' : 'password'" autocomplete="new-password" [(ngModel)]="confirmacion" maxlength="64">
            </div>
          </div>
          <label class="flex items-center gap-2 text-sm text-zinc-700"><input type="checkbox" class="h-4 w-4 accent-brand-600" [checked]="ver()" (change)="ver.set(!ver())"> Mostrar contraseñas</label>
          @if (error()) { <p class="alert-error" role="alert">{{ error() }}</p> }
          <div class="flex justify-end">
            <button type="submit" class="btn-dark" [disabled]="guardando()"><app-icon name="lock" size="w-4 h-4" /> {{ guardando() ? 'Guardando…' : 'Cambiar contraseña' }}</button>
          </div>
        </form>
      </section>
    </div>
  `
})
export class PerfilComponent {
  private http = inject(HttpClient);
  private alerts = inject(AlertService);
  auth = inject(AuthService);
  etiqueta = etiqueta;

  perfil = signal<UsuarioSistema | null>(null);
  errorPerfil = signal('');
  actual = '';
  nueva = '';
  confirmacion = '';
  ver = signal(false);
  guardando = signal(false);
  error = signal('');

  constructor() {
    this.http.get<UsuarioSistema>(`${API}/cuenta`).subscribe({
      next: p => this.perfil.set(p),
      error: err => this.errorPerfil.set(mensajeError(err))
    });
    if (inject(ActivatedRoute).snapshot.fragment === 'clave') {
      setTimeout(() => document.getElementById('cl-actual')?.focus(), 300);
    }
  }

  iniciales(nombre: string) {
    const p = nombre.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? p[0]?.[1] ?? '')).toUpperCase();
  }

  cambiar() {
    this.error.set('');
    if (!this.actual) { this.error.set('Ingresa tu contraseña actual.'); return; }
    if (this.nueva.length < 8) { this.error.set('La nueva contraseña debe tener al menos 8 caracteres.'); return; }
    if (this.nueva !== this.confirmacion) { this.error.set('Las contraseñas nuevas no coinciden.'); return; }
    this.guardando.set(true);
    this.http.patch<void>(`${API}/cuenta/clave`, { actual: this.actual, password: this.nueva, confirmacion: this.confirmacion }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.actual = this.nueva = this.confirmacion = '';
        this.alerts.toast('Contraseña actualizada');
      },
      error: err => { this.guardando.set(false); this.error.set(mensajeError(err)); }
    });
  }
}
