import { AuthService } from '../../core/services/auth.service';
import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { EstadoOperacion, EstimacionDuracion, HistorialOperacion, Operacion, OperacionForm, PaqueteTour, RecursoCandidato, SalidaProgramada } from '../../core/models';
import { TourStore } from '../../core/services/tour-store.service';
import { AlertService } from '../../core/services/alert.service';
import { BadgeComponent } from '../../shared/badge.component';
import { IconComponent } from '../../shared/icon.component';
import { ModalComponent } from '../../shared/modal.component';
import { filtrarEscritura, filtrarPegado, sinRueda } from '../../core/utils/filtro';
import { FormValidacion, V } from '../../core/utils/validacion';
import { etiqueta, iconoLugar } from '../../core/utils/etiquetas';
import { hoy } from '../../core/utils/date.util';

type Grupo = '' | 'PENDIENTES' | 'EN_CURSO' | 'CERRADAS';
type Ventana = 'form' | 'asignar' | 'estado' | 'historial' | null;

const EN_CURSO: EstadoOperacion[] = ['ASIGNADO', 'EMBARQUE', 'EN_RUTA'];
const CERRADO: EstadoOperacion[] = ['FINALIZADO', 'CANCELADO'];

interface GrupoTraslados {
  clave: string;
  salidaId: number | null;
  salida?: SalidaProgramada;
  paquete?: PaqueteTour;
  todos: Operacion[];
  visibles: Operacion[];
  primera?: Operacion;
  proxima?: Operacion;
  pax: number;
  progreso: { total: number; asignados: number; enCurso: number; completados: number };
  pendientesRuta: number;
}

import { PageHeaderComponent } from '../../shared/page-header.component';
import { PaginacionComponent } from '../../shared/paginacion.component';
import { TarjetaDatoComponent } from '../../shared/tarjeta-dato.component';
@Component({
  selector: 'app-operaciones',
  standalone: true,
  imports: [TarjetaDatoComponent, PaginacionComponent, PageHeaderComponent, FormsModule, DatePipe, RouterLink, BadgeComponent, IconComponent, ModalComponent],
  templateUrl: './operaciones.component.html'
})
export class OperacionesComponent {
  store = inject(TourStore);
  private alerts = inject(AlertService);
  gestiona = inject(AuthService).puede('GESTIONAR_OPERACIONES');
  etiqueta = etiqueta;
  iconoLugar = iconoLugar;

  grupos: { valor: Grupo; texto: string }[] = [
    { valor: '', texto: 'Todas' }, { valor: 'PENDIENTES', texto: 'Por asignar' },
    { valor: 'EN_CURSO', texto: 'En curso' }, { valor: 'CERRADAS', texto: 'Cerradas' }
  ];
  grupo = signal<Grupo>('');
  filtroSalida = signal<number | null>(null);
  ventana = signal<Ventana>(null);
  actual = signal<Operacion | null>(null);

  editId: number | null = null;
  form: OperacionForm = this.vacio();
  v = new FormValidacion(() => {
    const f = this.form;
    const llegadaMala = !!f.horaEstimadaLlegada && !!f.horaProgramadaSalida && f.horaEstimadaLlegada <= f.horaProgramadaSalida;
    return {
      origen: f.origenId ? null : 'Selecciona el origen.',
      destino: !f.destinoId ? 'Selecciona el destino.' : (f.destinoId === f.origenId ? 'El destino debe ser distinto del origen.' : null),
      salida: f.horaProgramadaSalida ? null : 'La hora de salida es obligatoria.',
      llegada: llegadaMala ? 'La llegada debe ser posterior a la salida.' : null,
      pax: V.entero(f.paxProgramados, 'Los pasajeros', 1, 999),
      recursos: (f.vehiculoId === null) !== (f.conductorId === null) ? 'Elige vehículo y conductor juntos (o deja ambos vacíos).' : null,
      observaciones: V.texto(f.observaciones, 'Las observaciones', 200)
    };
  });

  candidatos = signal<RecursoCandidato[]>([]);
  cargandoCandidatos = signal(false);
  vehiculoSel: number | null = null;
  conductorSel: number | null = null;
  guiaSel: number | null = null;
  guiasDisponibles = computed(() => this.store.guias().filter(g => g.estado !== 'INACTIVO'));
  salidaDe(o: Operacion) { return o.salidaId ? this.store.getSalida(o.salidaId) : undefined; }
  private guiaCambio(o: Operacion) { return !!o.salidaId && this.guiaSel !== (this.salidaDe(o)?.guiaId ?? null); }
  puedeAsignar(o: Operacion) { return (!!this.vehiculoSel && !!this.conductorSel) || this.guiaCambio(o); }

  nuevoEstado: EstadoOperacion | null = null;
  observacion = '';

  historial = signal<HistorialOperacion[]>([]);

  rutas = signal<Map<number, number[]>>(new Map());
  generando = signal<number | null>(null);
  private cargarRutas() {
    for (const p of this.store.paquetes()) {
      if (this.rutas().has(p.paqueteId)) continue;
      this.store.tramos(p.paqueteId).subscribe({
        next: t => { const m = new Map(this.rutas()); m.set(p.paqueteId, t.map(x => x.tramoId!)); this.rutas.set(m); }
      });
    }
  }

  generar(g: GrupoTraslados) {
    if (!g.salidaId || this.store.ocupado()) return;
    const id = g.salidaId;
    this.generando.set(id);
    this.store.generarTraslados(id).subscribe({
      next: r => {
        this.generando.set(null);
        this.store.cargarOperaciones();
        this.abrirGrupo(id);
        this.alerts.toast(`${r.creados} traslado(s) generados desde la ruta`);
      },
      error: err => { this.generando.set(null); this.alerts.error(this.store.error(err), 'No se generaron los traslados'); }
    });
  }

  constructor() {
    const salida = Number(inject(ActivatedRoute).snapshot.queryParamMap.get('salida'));
    if (salida) { this.filtroSalida.set(salida); this.abrirGrupo(salida); }
    this.store.cargar();
    this.store.cargarOperaciones();
    this.store.cargarSalidas();
    effect(() => { if (this.store.paquetes().length) untracked(() => this.cargarRutas()); });
  }

  private cumple(o: Operacion) {
    const g = this.grupo();
    if (g === 'PENDIENTES') return o.estadoActual === 'PROGRAMADO';
    if (g === 'EN_CURSO') return EN_CURSO.includes(o.estadoActual);
    if (g === 'CERRADAS') return CERRADO.includes(o.estadoActual);
    return true;
  }

  filas = computed<GrupoTraslados[]>(() => {
    const filtro = this.filtroSalida();
    const porSalida = new Map<string, Operacion[]>();
    for (const o of this.store.operaciones()) {
      if (filtro && o.salidaId !== filtro) continue;
      const clave = o.salidaId ? 's' + o.salidaId : 'sueltos';
      porSalida.set(clave, [...(porSalida.get(clave) ?? []), o]);
    }
    if (this.grupo() === '') {
      for (const s of this.salidasActivas()) {
        if (filtro && s.salidaId !== filtro) continue;
        if (s.fechaFin < hoy() || s.cuposMaximos - s.cuposDisponibles === 0) continue;
        if (!porSalida.has('s' + s.salidaId)) porSalida.set('s' + s.salidaId, []);
      }
    }
    const ahora = new Date().toISOString().slice(0, 16);
    const grupos: GrupoTraslados[] = [];
    for (const [clave, lista] of porSalida) {
      const todos = [...lista].sort((a, b) => a.horaProgramadaSalida.localeCompare(b.horaProgramadaSalida));
      const visibles = todos.filter(o => this.cumple(o));
      if (todos.length && !visibles.length) continue;
      const salidaId = clave === 'sueltos' ? null : Number(clave.slice(1));
      const salida = salidaId ? this.store.getSalida(salidaId) : undefined;
      const activos = todos.filter(o => o.estadoActual !== 'CANCELADO');
      const abiertos = todos.filter(o => !CERRADO.includes(o.estadoActual));
      const ruta = salida ? this.rutas().get(salida.paqueteId) ?? [] : [];
      const cubiertos = new Set(activos.map(o => o.tramoId).filter(t => t !== null));
      grupos.push({
        clave, salidaId, salida, paquete: this.store.getPaquete(salida?.paqueteId), todos, visibles,
        primera: activos[0] ?? todos[0],
        proxima: abiertos.find(o => o.horaProgramadaSalida.slice(0, 16) >= ahora) ?? abiertos[0] ?? todos[todos.length - 1],
        pax: salida ? salida.cuposMaximos - salida.cuposDisponibles : todos.reduce((n, o) => n + o.paxProgramados, 0),
        progreso: {
          total: activos.length,
          asignados: activos.filter(o => o.estadoActual !== 'PROGRAMADO').length,
          enCurso: activos.filter(o => o.estadoActual === 'EMBARQUE' || o.estadoActual === 'EN_RUTA').length,
          completados: activos.filter(o => o.estadoActual === 'FINALIZADO').length
        },
        pendientesRuta: ruta.filter(t => !cubiertos.has(t)).length
      });
    }
    const inicio = (g: GrupoTraslados) => g.todos[0]?.horaProgramadaSalida ?? (g.salida?.fechaInicio ?? '') + 'T99';
    return grupos.sort((a, b) => inicio(a).localeCompare(inicio(b)));
  });

  abiertos = signal<Set<string>>(new Set());
  alternarGrupo(clave: string) {
    const s = new Set(this.abiertos());
    if (s.has(clave)) s.delete(clave); else s.add(clave);
    this.abiertos.set(s);
  }
  private abrirGrupo(salidaId: number | null) {
    const s = new Set(this.abiertos());
    s.add(salidaId ? 's' + salidaId : 'sueltos');
    this.abiertos.set(s);
  }
  puedeGenerar(g: GrupoTraslados) {
    return this.puedeAnadir(g) && !!g.salida && g.pendientesRuta > 0 && g.pax > 0;
  }
  ancho(n: number, total: number) { return total ? (n * 100 / total) + '%' : '0%'; }
  puedeAnadir(g: GrupoTraslados) {
    return this.gestiona && (!g.salida || g.salida.estado === 'PROGRAMADA' || g.salida.estado === 'GARANTIZADA');
  }

  pagina = signal(0);
  visibles = computed(() => {
    const filas = this.filas();
    const pagina = Math.min(this.pagina(), Math.max(0, Math.ceil(filas.length / 10) - 1));
    return filas.slice(pagina * 10, pagina * 10 + 10);
  });

  resumen = computed(() => {
    const ops = this.store.operaciones();
    return {
      porAsignar: ops.filter(o => o.estadoActual === 'PROGRAMADO').length,
      enCurso: ops.filter(o => EN_CURSO.includes(o.estadoActual)).length,
      retrasadas: ops.filter(o => (o.minRetrasoSalida ?? 0) > 15
        || (['PROGRAMADO', 'ASIGNADO', 'EMBARQUE'].includes(o.estadoActual) && new Date(o.horaProgramadaSalida) < new Date())).length,
      hoy: ops.filter(o => o.horaProgramadaSalida.startsWith(hoy())).length
    };
  });

  salidasActivas = computed(() => this.store.salidas()
    .filter(s => s.estado === 'PROGRAMADA' || s.estado === 'GARANTIZADA')
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio)));

  nombreSalida(id?: number | null): string {
    const s = this.store.getSalida(id);
    if (!s) return '';
    return `${this.store.getPaquete(s.paqueteId)?.nombre ?? 'Salida'} · ${s.fechaInicio.split('-').reverse().join('/')}`;
  }

  esFinal(o: Operacion) { return !!this.store.getEstadoOperacion(o.estadoActual)?.esFinal; }
  siguientes(o: Operacion) { return this.store.getEstadoOperacion(o.estadoActual)?.siguientes ?? []; }

  private vacio(): OperacionForm {
    return { salidaId: this.filtroSalida(), origenId: null, destinoId: null, vehiculoId: null, conductorId: null,
      paxProgramados: null, horaProgramadaSalida: '', horaEstimadaLlegada: null, observaciones: '' };
  }

  proveedorSel: number | null = null;
  estimacion = signal<EstimacionDuracion | null>(null);
  get vehiculosProveedor() { return this.store.vehiculos().filter(x => (x.proveedorId ?? 0) === this.proveedorSel); }
  get conductoresProveedor() { return this.store.conductores().filter(c => (c.proveedorId ?? 0) === this.proveedorSel); }

  cambioRuta() { this.estimacion.set(null); }
  cambioProveedor(id: number | null) {
    this.proveedorSel = id;
    this.form.vehiculoId = null;
    this.form.conductorId = null;
  }

  calcularLlegada() {
    const f = this.form;
    if (!f.origenId || !f.destinoId || f.origenId === f.destinoId) { this.alerts.toast('Elige origen y destino', 'info'); return; }
    this.store.estimarDuracion(f.origenId, f.destinoId).subscribe({
      next: e => {
        this.estimacion.set(e);
        if (e.minutos && f.horaProgramadaSalida) {
          const d = new Date(f.horaProgramadaSalida);
          d.setMinutes(d.getMinutes() + e.minutos);
          const p = (n: number) => String(n).padStart(2, '0');
          this.form.horaEstimadaLlegada = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
        }
      },
      error: err => this.alerts.error(this.store.error(err))
    });
  }
  cambioSalida() {
    const s = this.store.getSalida(this.form.salidaId);
    if (s && !this.form.paxProgramados) this.form.paxProgramados = Math.max(1, s.cuposMaximos - s.cuposDisponibles) || null;
    if (s && !this.form.horaProgramadaSalida) this.form.horaProgramadaSalida = s.fechaInicio + 'T08:00';
  }

  nueva() {
    this.editId = null;
    this.proveedorSel = 0;
    this.estimacion.set(null);
    this.form = this.vacio();
    this.cambioSalida();
    this.v.reiniciar();
    this.ventana.set('form');
  }

  nuevaPara(g: GrupoTraslados) {
    this.nueva();
    this.form.salidaId = g.salidaId;
    const ultimo = [...g.todos].reverse().find(o => o.estadoActual !== 'CANCELADO');
    if (ultimo) {
      this.form.origenId = ultimo.destinoId;
      this.form.horaProgramadaSalida = (ultimo.horaEstimadaLlegada ?? ultimo.horaProgramadaSalida).slice(0, 16);
      if (ultimo.vehiculoId && ultimo.conductorId) {
        this.proveedorSel = ultimo.proveedorId ?? 0;
        this.form.vehiculoId = ultimo.vehiculoId;
        this.form.conductorId = ultimo.conductorId;
      }
    } else {
      this.form.horaProgramadaSalida = '';
    }
    this.form.paxProgramados = null;
    this.cambioSalida();
    this.abrirGrupo(g.salidaId);
  }

  editar(o: Operacion) {
    this.editId = o.operacionId;
    this.proveedorSel = o.vehiculoId ? (o.proveedorId ?? 0) : null;
    this.estimacion.set(null);
    this.form = {
      salidaId: o.salidaId, origenId: o.origenId, destinoId: o.destinoId, vehiculoId: o.vehiculoId,
      conductorId: o.conductorId, paxProgramados: o.paxProgramados, horaProgramadaSalida: o.horaProgramadaSalida.slice(0, 16),
      horaEstimadaLlegada: o.horaEstimadaLlegada ? o.horaEstimadaLlegada.slice(0, 16) : null, observaciones: o.observaciones
    };
    this.v.reiniciar();
    this.ventana.set('form');
  }

  guardar() {
    if (this.store.ocupado()) return;
    if (!this.v.valido()) { this.alerts.toast('Revisa los campos marcados en rojo', 'error'); return; }
    const f = this.form;
    const datos: OperacionForm = { ...f, horaEstimadaLlegada: f.horaEstimadaLlegada || null, observaciones: f.observaciones.trim() };
    const editando = this.editId !== null;
    this.ejecutar(this.store.guardarOperacion(datos, this.editId), editando ? 'Operación actualizada' : 'Operación creada');
  }

  abrirAsignar(o: Operacion) {
    this.actual.set(o);
    this.vehiculoSel = null;
    this.conductorSel = null;
    this.guiaSel = this.salidaDe(o)?.guiaId ?? null;
    this.candidatos.set([]);
    this.cargandoCandidatos.set(true);
    this.ventana.set('asignar');
    this.store.candidatos(o.operacionId).subscribe({
      next: lista => { this.candidatos.set(lista); this.cargandoCandidatos.set(false); },
      error: err => { this.cargandoCandidatos.set(false); this.alerts.error(this.store.error(err)); }
    });
  }

  vehiculosCand = computed(() => this.candidatos().filter(c => c.tipoRecurso === 'VEHICULO'));
  conductoresCand() {
    const v = this.vehiculosCand().find(c => c.recursoId === this.vehiculoSel);
    return this.candidatos().filter(c => c.tipoRecurso === 'CONDUCTOR' && (!v || c.proveedorId === v.proveedorId));
  }
  elegirVehiculo(c: RecursoCandidato) {
    if (c.motivo) return;
    this.vehiculoSel = c.recursoId;
    const cond = this.candidatos().find(x => x.recursoId === this.conductorSel && x.tipoRecurso === 'CONDUCTOR');
    if (cond && cond.proveedorId !== c.proveedorId) this.conductorSel = null;
  }
  elegirConductor(c: RecursoCandidato) { if (!c.motivo) this.conductorSel = c.recursoId; }

  asignarAutomatico() {
    const o = this.actual();
    if (o) this.ejecutar(this.conGuia(o, this.store.asignarAutomatico(o.operacionId)), 'Recursos asignados automáticamente');
  }
  asignarManual() {
    const o = this.actual();
    if (!o) return;
    const recursos = !!this.vehiculoSel && !!this.conductorSel;
    if (!recursos && !this.guiaCambio(o)) { this.alerts.toast('Elige un vehículo y un conductor', 'error'); return; }
    const peticion = recursos ? this.store.asignarRecursos(o.operacionId, this.vehiculoSel!, this.conductorSel!) : of(null);
    this.ejecutar(this.conGuia(o, peticion), recursos ? 'Recursos asignados' : 'Guía asignado');
  }

  private conGuia(o: Operacion, peticion: Observable<unknown>): Observable<unknown> {
    const s = this.salidaDe(o);
    if (!s || !this.guiaCambio(o)) return peticion;
    return peticion.pipe(switchMap(() => this.store.guardarSalida({ paqueteId: s.paqueteId, fechaInicio: s.fechaInicio,
      cuposMaximos: s.cuposMaximos, guiaId: this.guiaSel, estado: s.estado }, s.salidaId)));
  }

  abrirEstado(o: Operacion, estado?: EstadoOperacion) {
    this.actual.set(o);
    this.nuevoEstado = estado ?? this.siguientes(o)[0] ?? null;
    this.observacion = '';
    this.ventana.set('estado');
  }
  async cambiarEstado() {
    const o = this.actual();
    if (!o || !this.nuevoEstado) return;
    if (this.nuevoEstado === 'CANCELADO' && !(await this.alerts.confirm(
      `Se cancelará el traslado ${o.codigoOperacion} y se avisará al conductor. No se puede deshacer.`, '¿Cancelar este traslado?', 'Sí, cancelar'))) return;
    if (this.observacion.length > 200) { this.alerts.toast('La observación admite máximo 200 caracteres', 'error'); return; }
    this.ejecutar(this.store.cambiarEstadoOperacion(o.operacionId, this.nuevoEstado, this.observacion.trim()),
      `${o.codigoOperacion}: ${etiqueta(this.nuevoEstado)}`);
  }

  verHistorial(o: Operacion) {
    this.actual.set(o);
    this.historial.set([]);
    this.ventana.set('historial');
    this.store.historialOperacion(o.operacionId).subscribe({
      next: h => this.historial.set(h),
      error: err => this.alerts.error(this.store.error(err))
    });
  }

  private ejecutar(peticion: Observable<unknown>, mensaje: string) {
    if (this.store.ocupado()) return;
    this.store.ocupado.set(true);
    peticion.subscribe({
      next: (r) => {
        const op = r as { operacionId?: number } | null;
        if (op?.operacionId) this.store.resaltar('operacion-' + op.operacionId);
        this.store.ocupado.set(false);
        this.store.cargarOperaciones();
        this.store.cargarSalidas();
        this.ventana.set(null);
        this.alerts.toast(mensaje);
      },
      error: err => {
        this.store.ocupado.set(false);
        this.alerts.error(this.store.error(err), 'La base de datos rechazó la operación');
      }
    });
  }

  filtrar(evento: Event, tipo: string) { filtrarEscritura(evento, tipo); }
  pegar(evento: Event, tipo: string) { filtrarPegado(evento, tipo); }
  rueda(evento: Event) { sinRueda(evento); }
}
