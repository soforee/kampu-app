import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TourStore } from '../../core/services/tour-store.service';
import { AlertService } from '../../core/services/alert.service';
import { ImagenService } from '../../core/services/imagen.service';
import { ActividadItinerario, PaqueteForm, TramoRuta } from '../../core/models';
import { DIAS_SEMANA } from '../../core/utils/etiquetas';
import { hoy } from '../../core/utils/date.util';
import { BadgeComponent } from '../../shared/badge.component';
import { IconComponent } from '../../shared/icon.component';
import { filtrarEscritura, filtrarPegado, sinRueda } from '../../core/utils/filtro';
import { FormValidacion, V } from '../../core/utils/validacion';
import { ModalComponent } from '../../shared/modal.component';

import { PageHeaderComponent } from '../../shared/page-header.component';
import { BuscadorComponent } from '../../shared/buscador.component';
@Component({
  selector: 'app-paquetes',
  standalone: true,
  imports: [BuscadorComponent, PageHeaderComponent, FormsModule, RouterLink, CurrencyPipe, BadgeComponent, IconComponent, ModalComponent],
  templateUrl: './paquetes.component.html'
})
export class PaquetesComponent {
  store = inject(TourStore);
  private alerts = inject(AlertService);
  imagenes = inject(ImagenService);

  texto = signal('');
  abierto = signal(false);
  fotoSeleccionada: File | null = null;
  vistaNueva = signal<string | null>(null);
  quitar = signal(false);
  editId: number | null = null;
  form: PaqueteForm = this.vacio();
  v = new FormValidacion(() => ({
    nombre: V.texto(this.form.nombre, 'El nombre', 100, true),
    descripcion: (this.form.descripcion ?? '').length > 4000 ? 'La descripción admite máximo 4000 caracteres.' : null,
    dias: V.entero(this.form.dias, 'Los días', 1, 99),
    noches: V.entero(this.form.noches, 'Las noches', 0, 99)
      ?? (this.form.noches > this.form.dias ? 'Las noches no pueden ser más que los días.' : null),
    precio: V.importe(this.form.precioBase, 'El precio base'),
    cupo: V.entero(this.form.cupoPorDefecto, 'El cupo por defecto', 1, 999),
    minimo: V.entero(this.form.minimoPasajeros, 'El mínimo de pasajeros', 1, 999)
      ?? ((this.form.minimoPasajeros ?? 0) > (this.form.cupoPorDefecto ?? 0) ? 'El mínimo no puede superar el cupo por defecto.' : null),
    diasOperacion: this.form.diasOperacion.includes('1') ? null : 'Elige al menos un día de operación.',
    anticipacion: V.entero(this.form.anticipacionMinHoras, 'La anticipación', 0, 720),
    hora: /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(this.form.horaInicio) ? null : 'Indica la hora de inicio (HH:MM).'
  }));
  diasSemana = DIAS_SEMANA;

  itinerario = signal<ActividadItinerario[]>([]);
  actividad = { diaNumero: 1, titulo: '', horaInicio: '', lugarId: null as number | null };

  ruta = signal<TramoRuta[]>([]);
  private rutaInicial = '[]';
  estimando = signal<number | null>(null);
  rutaTocada = signal(false);

  private cargarRuta(id: number) {
    this.store.tramos(id).subscribe({
      next: t => {
        const lista = t.map(x => ({ tramoId: x.tramoId, diaNumero: x.diaNumero, horaSalida: x.horaSalida, origenId: x.origenId,
          destinoId: x.destinoId, duracionMin: x.duracionMin, descripcion: x.descripcion ?? '' }));
        this.ruta.set(lista);
        this.rutaInicial = JSON.stringify(lista);
      }
    });
  }

  agregarTramo() {
    const lista = this.ruta();
    const ultimo = lista[lista.length - 1];
    this.ruta.set([...lista, { tramoId: null, diaNumero: ultimo?.diaNumero ?? 1, horaSalida: '', origenId: ultimo?.destinoId ?? null,
      destinoId: null, duracionMin: null, descripcion: '' }]);
  }

  quitarTramo(i: number) { this.ruta.set(this.ruta().filter((_, j) => j !== i)); }

  estimarTramo(i: number) {
    const t = this.ruta()[i];
    if (!t.origenId || !t.destinoId || t.origenId === t.destinoId) { this.alerts.toast('Elige origen y destino distintos', 'error'); return; }
    this.estimando.set(i);
    this.store.estimarDuracion(t.origenId, t.destinoId).subscribe({
      next: e => {
        this.estimando.set(null);
        if (e.minutos) { t.duracionMin = e.minutos; this.ruta.set([...this.ruta()]); }
        else this.alerts.toast(e.detalle || 'No se pudo estimar: escribe los minutos', 'error');
      },
      error: err => { this.estimando.set(null); this.alerts.error(this.store.error(err)); }
    });
  }

  errorTramo(t: TramoRuta): string | null {
    if (!Number.isInteger(t.diaNumero) || t.diaNumero < 1 || t.diaNumero > (this.form.dias || 1)) return `El día debe estar entre 1 y ${this.form.dias || 1}.`;
    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t.horaSalida ?? '')) return 'Indica la hora de salida.';
    if (!t.origenId || !t.destinoId) return 'Elige el origen y el destino.';
    if (t.origenId === t.destinoId) return 'El origen y el destino deben ser distintos.';
    if (!Number.isInteger(t.duracionMin) || t.duracionMin! < 1 || t.duracionMin! > 1440) return 'La duración va de 1 a 1440 minutos.';
    return null;
  }

  rutaValida() { return this.ruta().every(t => !this.errorTramo(t)); }

  private vacio(): PaqueteForm {
    return { nombre: '', descripcion: '', precioBase: null, dias: 1, noches: 0, imagen: '', estado: 'ACTIVO',
      cupoPorDefecto: 12, minimoPasajeros: 2, diasOperacion: '1111111', anticipacionMinHoras: 48, horaInicio: '08:00', serviciosIncluidos: '', serviciosNoIncluidos: '' };
  }

  opera(i: number) { return this.form.diasOperacion.charAt(i) === '1'; }
  alternarDia(i: number) {
    const d = this.form.diasOperacion.split('');
    d[i] = d[i] === '1' ? '0' : '1';
    this.form.diasOperacion = d.join('');
    this.v.tocar('diasOperacion');
  }

  private cargarItinerario(id: number) {
    this.store.itinerario(id).subscribe({ next: a => this.itinerario.set(a) });
  }
  agregarActividad() {
    if (!this.editId) return;
    if (!this.actividad.titulo.trim()) { this.alerts.toast('Escribe el título de la actividad', 'error'); return; }
    const id = this.editId;
    const datos = { diaNumero: this.actividad.diaNumero, orden: this.itinerario().filter(a => a.diaNumero === this.actividad.diaNumero).length + 1,
      lugarId: this.actividad.lugarId, titulo: this.actividad.titulo.trim(), descripcion: '', horaInicio: this.actividad.horaInicio };
    this.store.guardarActividad(id, datos, null).subscribe({
      next: () => { this.actividad = { diaNumero: this.actividad.diaNumero, titulo: '', horaInicio: '', lugarId: null }; this.cargarItinerario(id); },
      error: err => this.alerts.error(this.store.error(err))
    });
  }
  quitarActividad(a: ActividadItinerario) {
    this.store.eliminarActividad(a.paqueteId, a.itinerarioId).subscribe({
      next: () => this.cargarItinerario(a.paqueteId),
      error: err => this.alerts.error(this.store.error(err))
    });
  }

  filas = computed(() => {
    const t = this.texto().toLowerCase().trim();
    const hoyStr = hoy();
    return this.store.paquetes()
      .filter(p => !t || p.nombre.toLowerCase().includes(t) || p.descripcion.toLowerCase().includes(t))
      .map(p => ({
        paquete: p,
        proximas: this.store.salidasDe(p.paqueteId)
          .filter(s => (s.estado === 'PROGRAMADA' || s.estado === 'GARANTIZADA') && s.fechaInicio >= hoyStr && s.cuposDisponibles > 0).length
      }));
  });

  get vistaPrevia(): string | null {
    if (this.quitar()) return null;
    if (this.vistaNueva()) return this.vistaNueva();
    return this.imagenes.url(this.form.imagen);
  }

  elegir(event: any) {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) this.procesar(file);
  }

  soltar(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer && event.dataTransfer.files.length > 0) this.procesar(event.dataTransfer.files[0]);
  }

  private procesar(file: File) {
    const error = this.imagenes.validar(file);
    if (error) {
      this.alerts.error(error);
      return;
    }
    this.fotoSeleccionada = file;
    this.vistaNueva.set(URL.createObjectURL(file));
    this.quitar.set(false);
  }

  quitarImagen() {
    this.fotoSeleccionada = null;
    this.vistaNueva.set(null);
    this.quitar.set(true);
  }

  nuevo() {
    this.editId = null;
    this.form = this.vacio();
    this.itinerario.set([]);
    this.ruta.set([]);
    this.rutaInicial = '[]';
    this.rutaTocada.set(false);
    this.reiniciarImagen();
    this.v.reiniciar();
    this.abierto.set(true);
  }

  private reiniciarImagen() {
    this.fotoSeleccionada = null;
    this.vistaNueva.set(null);
    this.quitar.set(false);
  }

  editar(id: number) {
    const p = this.store.getPaquete(id)!;
    this.editId = p.paqueteId;
    this.form = {
      nombre: p.nombre, descripcion: p.descripcion, precioBase: p.precioBase, dias: p.dias, noches: p.noches,
      imagen: this.imagenes.url(p.imagen) ? p.imagen : '', estado: p.estado,
      cupoPorDefecto: p.cupoPorDefecto, minimoPasajeros: p.minimoPasajeros, diasOperacion: p.diasOperacion,
      anticipacionMinHoras: p.anticipacionMinHoras, horaInicio: p.horaInicio, serviciosIncluidos: p.serviciosIncluidos ?? '',
      serviciosNoIncluidos: p.serviciosNoIncluidos ?? ''
    };
    this.itinerario.set([]);
    this.cargarItinerario(p.paqueteId);
    this.ruta.set([]);
    this.rutaInicial = '[]';
    this.rutaTocada.set(false);
    this.cargarRuta(p.paqueteId);
    this.reiniciarImagen();
    this.v.reiniciar();
    this.abierto.set(true);
  }

  sugerirNoches() {
    if (this.form.dias >= 1) this.form.noches = this.form.dias - 1;
    this.v.tocar('noches');
  }

  nochesInusuales() {
    return this.form.dias >= 1 && this.form.noches !== this.form.dias - 1 && this.form.noches <= this.form.dias;
  }

  guardar() {
    if (this.store.ocupado()) return;
    if (!this.v.valido()) { this.alerts.toast('Revisa los campos marcados en rojo', 'error'); return; }
    if (!this.rutaValida()) { this.rutaTocada.set(true); this.alerts.toast('Revisa los tramos de la ruta', 'error'); return; }
    this.store.ocupado.set(true);
    if (this.fotoSeleccionada) {
      this.imagenes.subir(this.fotoSeleccionada).subscribe({
        next: (r) => this.enviarPaquete(r.imagen),
        error: (err) => this.fallo(err)
      });
    } else {
      this.enviarPaquete(this.quitar() ? '' : this.form.imagen);
    }
  }

  private enviarPaquete(imagen: string) {
    const f = this.form;
    const datos: PaqueteForm = {
      nombre: f.nombre.trim(), descripcion: (f.descripcion ? f.descripcion : '').trim(), precioBase: f.precioBase ?? 0,
      dias: f.dias, noches: f.noches, imagen: imagen, estado: f.estado,
      cupoPorDefecto: f.cupoPorDefecto, minimoPasajeros: f.minimoPasajeros, diasOperacion: f.diasOperacion,
      anticipacionMinHoras: f.anticipacionMinHoras, horaInicio: f.horaInicio, serviciosIncluidos: (f.serviciosIncluidos ?? '').trim(),
      serviciosNoIncluidos: (f.serviciosNoIncluidos ?? '').trim()
    };
    const editando = this.editId !== null;
    this.store.guardarPaquete(datos, this.editId).subscribe({
      next: (p) => {
        const listo = () => {
          this.store.resaltar('paquete-' + p.paqueteId);
          this.store.ocupado.set(false);
          this.store.cargarPaquetes();
          this.abierto.set(false);
          this.alerts.toast(editando ? 'Paquete actualizado' : 'Paquete creado');
        };
        const tramos = this.ruta().map(t => ({ ...t, descripcion: (t.descripcion ?? '').trim() }));
        if (JSON.stringify(this.ruta()) === this.rutaInicial) { listo(); return; }
        this.editId = p.paqueteId;
        this.store.guardarTramos(p.paqueteId, tramos).subscribe({
          next: () => listo(),
          error: (err) => { this.cargarRuta(p.paqueteId); this.fallo(err); }
        });
      },
      error: (err) => this.fallo(err)
    });
  }

  private fallo(err: unknown) {
    this.store.ocupado.set(false);
    this.alerts.error(this.store.error(err));
  }

  async eliminar(id: number) {
    if (!(await this.alerts.confirm('Quedará INACTIVO: no se vende más, pero se conservan sus salidas y reservas.', 'Retirar paquete'))) return;
    this.store.eliminarPaquete(id).subscribe({
      next: () => {
        this.store.cargarPaquetes();
        this.alerts.toast('Paquete retirado de la venta');
      },
      error: (err) => this.alerts.error(this.store.error(err))
    });
  }

  filtrar(evento: Event, tipo: string) { filtrarEscritura(evento, tipo); }
  pegar(evento: Event, tipo: string) { filtrarPegado(evento, tipo); }
  rueda(evento: Event) { sinRueda(evento); }
}
