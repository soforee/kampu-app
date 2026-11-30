import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActividadItinerario, AsistenciaSalida, EntradaDiario, EstadoAsistencia, EstadoCampo, MisAsignaciones, RecojoCampo, TipoIncidencia, TransporteSalida } from '../../core/models';
import { AlertService } from '../../core/services/alert.service';
import { CampoService } from '../../core/services/campo.service';
import { TourStore } from '../../core/services/tour-store.service';
import { mensajeError } from '../../core/utils/api';
import { diaActual, fechaDelDia, porVencer, textoVencimiento, tituloDia } from '../../core/utils/campo';
import { diasHasta, hoy } from '../../core/utils/date.util';
import { enlaceLlamada, enlaceWhatsapp, rutaGoogle, rutaWaze } from '../../core/utils/mapas';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { NovedadRapidaComponent, OpcionNovedad } from '../../shared/novedad-rapida.component';

type Salida = MisAsignaciones['salidas'][number];
type Pestana = 'itinerario' | 'pasajeros' | 'recojos' | 'notas';
type Accion = { texto: string; icono: string; hacer: 'INICIAR' | 'CERRAR' | 'FINALIZAR'; bloqueo: string | null };
interface Momento { hora: string; titulo: string; detalle: string; tipo: 'actividad' | 'traslado' }

@Component({
  selector: 'app-panel-guia',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, IconComponent, ModalComponent, NovedadRapidaComponent],
  templateUrl: './panel-guia.component.html'
})
export class PanelGuiaComponent implements OnInit {
  @Input({ required: true }) datos!: MisAsignaciones;
  @Input() agencia = '';
  @Output() cambio = new EventEmitter<MisAsignaciones>();

  private campo = inject(CampoService);
  private store = inject(TourStore);
  private alerts = inject(AlertService);
  google = rutaGoogle;
  waze = rutaWaze;
  whatsapp = enlaceWhatsapp;
  llamar = enlaceLlamada;
  tituloDia = tituloDia;
  textoVencimiento = textoVencimiento;

  lista = signal<Salida[]>([]);
  texto = signal('');
  abierta = signal<number | null>(null);
  pestana = signal<Pestana>('itinerario');
  dia = signal(1);
  enviando = signal<number | null>(null);
  descargando = signal<number | null>(null);
  cargando = signal(false);

  itinerario = signal<ActividadItinerario[]>([]);
  transporte = signal<TransporteSalida[]>([]);
  recojos = signal<RecojoCampo[]>([]);
  asistencia = signal<AsistenciaSalida | null>(null);
  diario = signal<EntradaDiario[]>([]);

  checklistDe = signal<Salida | null>(null);
  marcados = signal<Set<string>>(new Set());
  novedadDe = signal<Salida | null>(null);
  nota = { tipo: 'NOTA' as 'NOTA' | 'GASTO', descripcion: '', monto: null as number | null };

  itemsChecklist = [
    { codigo: 'LISTA', texto: 'Lista de pasajeros confirmada', ayuda: 'Revisé el manifiesto y los recojos' },
    { codigo: 'BOTIQUIN', texto: 'Botiquín completo', ayuda: 'Primeros auxilios y medicinas básicas' },
    { codigo: 'KIT', texto: 'Kit del tour', ayuda: 'Agua, impermeables, repelente, bloqueador' },
    { codigo: 'CONDUCTOR', texto: 'Coordiné con el conductor', ayuda: 'Hora y punto de recojo confirmados' }
  ];

  opcionesNovedad: OpcionNovedad[] = [
    { tipo: 'NO_SHOW', texto: 'Pasajero no llegó', detalle: 'Un pasajero no llegó al punto de encuentro', icono: 'users' },
    { tipo: 'CAMBIO_HORARIO', texto: 'Cambio de horario', detalle: 'Hay un cambio de horario en el itinerario', icono: 'clock' },
    { tipo: 'EMERGENCIA', texto: 'Emergencia', detalle: 'Emergencia con el grupo: llamen al guía', icono: 'alert', peligro: true },
    { tipo: 'OTRO', texto: 'Otro', detalle: 'Novedad en el tour', icono: 'info' }
  ];

  estadosAsistencia: { estado: EstadoAsistencia; texto: string; clase: string }[] = [
    { estado: 'PRESENTE', texto: 'Presente', clase: 'border-brand-600 bg-brand-600 text-white' },
    { estado: 'NO_SHOW', texto: 'No llegó', clase: 'border-rose-500 bg-rose-500 text-white' },
    { estado: 'REZAGO', texto: 'Rezago', clase: 'border-amber-500 bg-amber-500 text-white' }
  ];

  ngOnInit() { this.lista.set(this.datos.salidas); }

  diasDe(s: Salida) { return diasHasta(s.fechaFin) - diasHasta(s.fechaInicio) + 1; }
  rangoDias(s: Salida) { return Array.from({ length: this.diasDe(s) }, (_, i) => i + 1); }
  enCurso(s: Salida) { return s.estado !== 'CANCELADA' && s.estadoCampo !== 'FINALIZADA' && s.fechaInicio.slice(0, 10) <= hoy() && s.fechaFin.slice(0, 10) >= hoy(); }

  filtradas = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.lista().filter(s => !t || s.paqueteNombre.toLowerCase().includes(t) || (s.puntoEncuentro ?? '').toLowerCase().includes(t)
      || (this.abierta() === s.salidaId && (this.asistencia()?.pasajeros ?? []).some(p => p.pasajero.toLowerCase().includes(t))));
  });

  grupos = computed(() => {
    const mapa = new Map<string, { clave: string; titulo: string; orden: number; items: Salida[] }>();
    for (const s of this.filtradas()) {
      const g = this.enCurso(s) ? { clave: 'hoy', titulo: 'Hoy', orden: 0 }
        : s.fechaFin.slice(0, 10) < hoy() ? { clave: 'antes', titulo: 'Tours anteriores', orden: 10000 }
          : { clave: s.fechaInicio.slice(0, 10), titulo: tituloDia(s.fechaInicio), orden: diasHasta(s.fechaInicio) };
      if (!mapa.has(g.clave)) mapa.set(g.clave, { ...g, items: [] });
      mapa.get(g.clave)!.items.push(s);
    }
    return [...mapa.values()].sort((a, b) => a.orden - b.orden);
  });

  destacada = computed(() => this.lista().find(s => this.enCurso(s))
    ?? this.lista().filter(s => s.estado !== 'CANCELADA' && s.fechaInicio.slice(0, 10) > hoy()).sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio))[0] ?? null);

  alertas = computed(() => [porVencer('Tu carné de guía', this.datos.persona.vencCarne)].filter(v => !!v).map(v => v!));

  pasos(s: Salida) { return ['Inicio', ...this.rangoDias(s).map(n => 'Día ' + n), 'Fin']; }
  pasoActual(s: Salida) {
    if (s.estadoCampo === 'FINALIZADA') return this.diasDe(s) + 1;
    if (!s.estadoCampo) return 0;
    return Math.min(s.diasCerrados + 1, this.diasDe(s));
  }

  accion(s: Salida): Accion | null {
    if (s.estado === 'CANCELADA' || s.estadoCampo === 'FINALIZADA') return null;
    if (!s.estadoCampo) {
      return { texto: 'Iniciar tour', icono: 'flag', hacer: 'INICIAR',
        bloqueo: s.fechaInicio.slice(0, 10) > hoy() ? 'El tour empieza ' + tituloDia(s.fechaInicio).toLowerCase() : null };
    }
    const d = s.diasCerrados + 1;
    if (d < this.diasDe(s)) {
      const fecha = fechaDelDia(s.fechaInicio, d);
      return { texto: `Cerrar día ${d}`, icono: 'check', hacer: 'CERRAR', bloqueo: fecha > hoy() ? `El día ${d} es ${tituloDia(fecha).toLowerCase()}` : null };
    }
    return { texto: 'Finalizar tour', icono: 'check-circle', hacer: 'FINALIZAR',
      bloqueo: s.fechaFin.slice(0, 10) > hoy() ? 'Se finaliza el último día' : null };
  }

  private reemplazar(n: Salida) {
    this.lista.set(this.lista().map(x => x.salidaId === n.salidaId ? n : x));
    const d = { ...this.datos, salidas: this.lista() };
    this.campo.actualizarCache('resumen', d);
    this.cambio.emit(d);
  }

  async principal(s: Salida) {
    const a = this.accion(s);
    if (!a || a.bloqueo || this.enviando()) return;
    if (a.hacer === 'INICIAR') {
      this.marcados.set(new Set((s.checklist ?? '').split(',').filter(x => x)));
      this.checklistDe.set(s);
      return;
    }
    if (a.hacer === 'CERRAR') {
      const d = s.diasCerrados + 1;
      const obs = await this.alerts.texto(`Cerrar día ${d}`, 'Queda registrado el cierre del día y pasas al siguiente.', 'Comentario del día (opcional)', 'Cerrar día');
      if (obs === null) return;
      this.enviando.set(s.salidaId);
      this.campo.cerrarDia(s.salidaId, d, obs).subscribe({
        next: n => { this.enviando.set(null); this.reemplazar(n ?? { ...s, diasCerrados: d, estadoCampo: 'EN_CURSO' }); this.dia.set(d + 1); this.aviso(!!n, `Día ${d} cerrado`); },
        error: e => { this.enviando.set(null); this.alerts.error(mensajeError(e)); }
      });
      return;
    }
    const obs = await this.alerts.texto('Finalizar tour', 'Se registra la hora de cierre y se avisa a la agencia.', 'Observaciones de cierre (ej. sin novedades)', 'Finalizar');
    if (obs === null) return;
    this.cambiarEstado(s, 'FINALIZADA', obs);
  }

  cambiarEstado(s: Salida, estado: EstadoCampo, obs = '') {
    this.enviando.set(s.salidaId);
    this.campo.estadoSalida(s.salidaId, estado, obs).subscribe({
      next: n => {
        this.enviando.set(null);
        const ahora = new Date().toISOString().slice(0, 19);
        this.reemplazar(n && n.salidaId ? n : { ...s, estadoCampo: estado, inicioReal: s.inicioReal ?? ahora, finReal: estado === 'FINALIZADA' ? ahora : s.finReal });
        this.aviso(!!n, ({ EN_CURSO: 'En ruta', EN_ATRACTIVO: 'En el atractivo', FINALIZADA: 'Tour finalizado' } as Record<string, string>)[estado]);
      },
      error: e => { this.enviando.set(null); this.alerts.error(mensajeError(e)); }
    });
  }

  private aviso(enLinea: boolean, texto: string) {
    this.alerts.toast(enLinea ? texto : texto + ' · se enviará al volver la señal', enLinea ? 'success' : 'info');
  }

  alternarItem(codigo: string) {
    const m = new Set(this.marcados());
    if (m.has(codigo)) m.delete(codigo); else m.add(codigo);
    this.marcados.set(m);
  }
  checklistCompleto = computed(() => this.itemsChecklist.every(i => this.marcados().has(i.codigo)));

  iniciar() {
    const s = this.checklistDe();
    if (!s || !this.checklistCompleto()) return;
    const items = this.itemsChecklist.map(i => i.codigo).join(',');
    this.enviando.set(s.salidaId);
    this.campo.checklist(s.salidaId, items).subscribe({
      next: () => {
        this.checklistDe.set(null);
        this.cambiarEstado({ ...s, checklist: items }, 'EN_CURSO');
      },
      error: e => { this.enviando.set(null); this.alerts.error(mensajeError(e)); }
    });
  }

  abrir(s: Salida, pestana: Pestana = 'itinerario') {
    if (this.abierta() === s.salidaId && this.pestana() === pestana) { this.abierta.set(null); return; }
    this.pestana.set(pestana);
    if (this.abierta() === s.salidaId) return;
    this.abierta.set(s.salidaId);
    this.dia.set(diaActual(s.fechaInicio, s.fechaFin));
    this.itinerario.set([]); this.transporte.set([]); this.recojos.set([]); this.asistencia.set(null); this.diario.set([]);
    this.cargando.set(true);
    let faltan = 5;
    const listo = () => { if (--faltan === 0) this.cargando.set(false); };
    this.campo.itinerario(s.paqueteId, this.store.itinerario(s.paqueteId)).subscribe({ next: i => { this.itinerario.set(i); listo(); }, error: () => listo() });
    this.campo.transporte(s.salidaId).subscribe({ next: t => { this.transporte.set(t); listo(); }, error: () => listo() });
    this.campo.recojos(s.salidaId).subscribe({ next: r => { this.recojos.set(r); listo(); }, error: () => listo() });
    this.campo.asistencia(s.salidaId).subscribe({ next: a => { this.asistencia.set(a); listo(); }, error: () => { this.asistencia.set({ pasajeros: [], marcas: [] }); listo(); } });
    this.campo.diario(s.salidaId).subscribe({ next: d => { this.diario.set(d); listo(); }, error: () => listo() });
  }

  momentos(s: Salida, dia: number): Momento[] {
    const fecha = fechaDelDia(s.fechaInicio, dia);
    const actividades: Momento[] = this.itinerario().filter(a => a.diaNumero === dia).map(a => ({
      hora: a.horaInicio ?? '', titulo: a.titulo, detalle: [a.lugar, a.descripcion].filter(x => x).join(' · '), tipo: 'actividad' as const
    }));
    const traslados: Momento[] = this.transporte().filter(t => t.horaSalida.slice(0, 10) === fecha).map(t => ({
      hora: t.horaSalida.slice(11, 16), titulo: `${t.origen} → ${t.destino}`,
      detalle: [t.placa, t.conductor].filter(x => x).join(' · ') || 'Traslado por asignar', tipo: 'traslado' as const
    }));
    return [...actividades, ...traslados].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  }
  fechaDia(s: Salida, n: number) { return fechaDelDia(s.fechaInicio, n); }
  lineas(texto: string | null) { return (texto ?? '').split('\n').map(x => x.trim()).filter(x => x); }

  pasajerosFiltrados = computed(() => {
    const t = this.texto().trim().toLowerCase();
    const lista = this.asistencia()?.pasajeros ?? [];
    return t && lista.some(p => p.pasajero.toLowerCase().includes(t)) ? lista.filter(p => p.pasajero.toLowerCase().includes(t)) : lista;
  });

  puedeAsistencia(s: Salida) { return s.estado !== 'CANCELADA' && fechaDelDia(s.fechaInicio, this.dia()) <= hoy(); }
  marca(pasajeroId: number) { return this.asistencia()?.marcas.find(m => m.pasajeroId === pasajeroId && m.dia === this.dia())?.estado ?? null; }
  contar(e: EstadoAsistencia) { return this.asistencia()?.marcas.filter(m => m.dia === this.dia() && m.estado === e).length ?? 0; }

  asistir(s: Salida, pasajeroId: number, estado: EstadoAsistencia) {
    const a = this.asistencia();
    if (!a || !this.puedeAsistencia(s)) return;
    const nuevo = this.marca(pasajeroId) === estado ? null : estado;
    const dia = this.dia();
    const marcas = a.marcas.filter(m => !(m.pasajeroId === pasajeroId && m.dia === dia));
    const siguiente = { ...a, marcas: nuevo ? [...marcas, { pasajeroId, dia, estado: nuevo }] : marcas };
    this.asistencia.set(siguiente);
    this.campo.actualizarCache('asistencia-' + s.salidaId, siguiente);
    this.campo.marcarAsistencia(s.salidaId, pasajeroId, dia, nuevo).subscribe({
      error: e => { this.asistencia.set(a); this.campo.actualizarCache('asistencia-' + s.salidaId, a); this.alerts.error(mensajeError(e)); }
    });
  }

  notasDelDia = computed(() => this.diario().filter(d => (d.tipo === 'NOTA' || d.tipo === 'GASTO') && d.dia === this.dia()));
  totalGastos = computed(() => this.diario().filter(d => d.tipo === 'GASTO').reduce((n, d) => n + (d.monto ?? 0), 0));
  cierres = computed(() => this.diario().filter(d => d.tipo === 'CIERRE_DIA'));

  agregarNota(s: Salida) {
    const n = this.nota;
    if (n.descripcion.trim().length < 3) { this.alerts.toast('Escribe la nota (al menos 3 caracteres)', 'error'); return; }
    if (n.tipo === 'GASTO' && !(Number(n.monto) > 0)) { this.alerts.toast('Indica el monto del gasto', 'error'); return; }
    const datos = { dia: this.dia(), tipo: n.tipo, descripcion: n.descripcion.trim(), monto: n.tipo === 'GASTO' ? Number(n.monto) : null };
    this.campo.agregarNota(s.salidaId, datos).subscribe({
      next: r => {
        const entrada: EntradaDiario = { entradaId: r?.entradaId ?? -Date.now(), dia: datos.dia, tipo: datos.tipo, descripcion: datos.descripcion,
          monto: datos.monto, fecha: new Date().toISOString().slice(0, 19) };
        this.diario.set([...this.diario(), entrada]);
        this.campo.actualizarCache('diario-' + s.salidaId, this.diario());
        this.nota = { tipo: n.tipo, descripcion: '', monto: null };
        this.aviso(!!r, n.tipo === 'GASTO' ? 'Gasto anotado' : 'Nota guardada');
      },
      error: e => this.alerts.error(mensajeError(e))
    });
  }

  quitarNota(s: Salida, e: EntradaDiario) {
    if (e.entradaId < 0) return;
    this.campo.quitarNota(e.entradaId).subscribe({
      next: () => { this.diario.set(this.diario().filter(x => x.entradaId !== e.entradaId)); this.campo.actualizarCache('diario-' + s.salidaId, this.diario()); },
      error: err => this.alerts.error(mensajeError(err))
    });
  }

  reportar(e: { tipo: TipoIncidencia; descripcion: string }) {
    const s = this.novedadDe();
    if (!s) return;
    this.enviando.set(-1);
    this.campo.reportar({ operacionId: null, salidaId: s.salidaId, tipo: e.tipo, descripcion: e.descripcion }).subscribe({
      next: r => { this.enviando.set(null); this.novedadDe.set(null); this.aviso(!!r, 'Novedad enviada a la agencia'); },
      error: err => { this.enviando.set(null); this.alerts.error(mensajeError(err)); }
    });
  }

  pdf(salidaId: number) {
    this.descargando.set(salidaId);
    this.campo.manifiestoPdf(salidaId).subscribe({
      next: b => {
        this.descargando.set(null);
        const url = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = url; a.download = `manifiesto-salida-${salidaId}.pdf`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      },
      error: e => { this.descargando.set(null); this.alerts.error(mensajeError(e)); }
    });
  }
}
