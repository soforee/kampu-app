import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MisAsignaciones, MiVehiculo, PasajeroTraslado, RecojoCampo, TipoIncidencia, TrasladoConductor } from '../../core/models';
import { AlertService } from '../../core/services/alert.service';
import { CampoService } from '../../core/services/campo.service';
import { mensajeError } from '../../core/utils/api';
import { enCuanto, esHoy, grupoDeFecha, porVencer, textoVencimiento, Vencimiento } from '../../core/utils/campo';
import { hoy } from '../../core/utils/date.util';
import { etiqueta } from '../../core/utils/etiquetas';
import { enlaceLlamada, enlaceWhatsapp, rutaGoogle, rutaWaze } from '../../core/utils/mapas';
import { IconComponent } from '../../shared/icon.component';
import { LogoComponent } from '../../shared/logo.component';
import { NovedadRapidaComponent, OpcionNovedad } from '../../shared/novedad-rapida.component';

type Accion = { texto: string; ayuda: string; icono: string; hacer: 'EMBARQUE' | 'LLEGADA' | 'EN_RUTA' | 'FINALIZADO'; bloqueo: string | null };

@Component({
  selector: 'app-panel-conductor',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink, IconComponent, LogoComponent, NovedadRapidaComponent],
  templateUrl: './panel-conductor.component.html'
})
export class PanelConductorComponent implements OnInit {
  @Input({ required: true }) datos!: MisAsignaciones;
  @Input() agencia = '';
  @Output() cambio = new EventEmitter<MisAsignaciones>();

  private campo = inject(CampoService);
  private alerts = inject(AlertService);
  etiqueta = etiqueta;
  google = rutaGoogle;
  waze = rutaWaze;
  whatsapp = enlaceWhatsapp;
  llamar = enlaceLlamada;
  enCuanto = enCuanto;
  textoVencimiento = textoVencimiento;

  ahora = signal(Date.now());
  texto = signal('');
  lista = signal<TrasladoConductor[]>([]);
  vehiculo = signal<MiVehiculo | null>(null);
  abierto = signal<number | null>(null);
  recojos = signal<RecojoCampo[]>([]);
  abordaje = signal<PasajeroTraslado[]>([]);
  cargandoDetalle = signal(false);
  enviando = signal<number | null>(null);
  marcando = signal<number | null>(null);
  novedadDe = signal<TrasladoConductor | null>(null);
  mostrarAnteriores = signal(false);
  cartel = signal<{ nombres: string[]; paquete: string | null } | null>(null);

  opcionesNovedad: OpcionNovedad[] = [
    { tipo: 'NO_SHOW', texto: 'Pasajero no se presentó', detalle: 'Pasajero no se presentó al recojo', icono: 'users' },
    { tipo: 'TRAFICO', texto: 'Retraso', detalle: 'Voy con retraso', icono: 'clock' },
    { tipo: 'RETRASO_VUELO', texto: 'Vuelo retrasado', detalle: 'El vuelo llega con retraso', icono: 'plane' },
    { tipo: 'FALLA_MECANICA', texto: 'Problema mecánico', detalle: 'Problema mecánico en la unidad', icono: 'truck' },
    { tipo: 'ACCIDENTE', texto: 'Accidente', detalle: 'Accidente en ruta', icono: 'alert', peligro: true },
    { tipo: 'OTRO', texto: 'Otro', detalle: 'Novedad en ruta', icono: 'info' }
  ];

  pasos = ['Asignado', 'En camino', 'En el recojo', 'A bordo', 'Finalizado'];
  esHoyFecha = esHoy;

  ir(t: TrasladoConductor) {
    const recojo = this.indice(t) < 3;
    return recojo ? { recojo, lat: t.origenLatitud, lon: t.origenLongitud, nombre: t.origen + (t.origenDireccion ? ' ' + t.origenDireccion : '') }
      : { recojo, lat: t.destinoLatitud, lon: t.destinoLongitud, nombre: t.destino + (t.destinoDireccion ? ' ' + t.destinoDireccion : '') };
  }

  constructor() {
    const reloj = setInterval(() => this.ahora.set(Date.now()), 60000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }

  ngOnInit() {
    this.lista.set(this.datos.traslados);
    this.campo.vehiculo().subscribe({ next: v => this.vehiculo.set(v), error: () => undefined });
  }

  filtrados = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.lista().filter(x => !t || [x.codigoOperacion, x.origen, x.destino, x.paqueteNombre ?? '', x.placa ?? '']
      .some(c => c.toLowerCase().includes(t)));
  });

  grupos = computed(() => {
    const mapa = new Map<string, { clave: string; titulo: string; orden: number; items: TrasladoConductor[] }>();
    for (const t of this.filtrados()) {
      const g = grupoDeFecha(t.horaSalida);
      if (!mapa.has(g.clave)) mapa.set(g.clave, { ...g, items: [] });
      mapa.get(g.clave)!.items.push(t);
    }
    const grupos = [...mapa.values()].sort((a, b) => a.orden - b.orden);
    for (const g of grupos) {
      g.items.sort((a, b) => g.clave === 'antes' ? b.horaSalida.localeCompare(a.horaSalida) : a.horaSalida.localeCompare(b.horaSalida));
    }
    return grupos;
  });

  hayAnteriores = computed(() => this.grupos().some(g => g.clave === 'antes'));

  proximo = computed(() => {
    const abiertos = this.lista().filter(t => t.estado !== 'FINALIZADO' && t.horaSalida.slice(0, 10) >= hoy());
    return abiertos.find(t => t.estado === 'EMBARQUE' || t.estado === 'EN_RUTA')
      ?? [...abiertos].sort((a, b) => a.horaSalida.localeCompare(b.horaSalida))[0] ?? null;
  });

  delDia = computed(() => {
    const deHoy = this.lista().filter(t => esHoy(t.horaSalida));
    const j = this.vehiculo()?.jornadas?.find(x => x.fecha === hoy()) ?? null;
    return {
      total: deHoy.length,
      hechos: deHoy.filter(t => t.estado === 'FINALIZADO').length,
      pax: deHoy.reduce((n, t) => n + t.paxProgramados, 0),
      km: j && j.kmFinal != null ? j.kmFinal - j.kmInicial : null,
      jornada: j
    };
  });

  alertas = computed(() => {
    const v = this.vehiculo()?.vehiculo;
    const docs: (Vencimiento | null)[] = [
      porVencer('Tu licencia', this.datos.persona.vencLicencia),
      porVencer('SOAT de ' + (v?.placa ?? ''), v?.vencSoat), porVencer('Revisión técnica de ' + (v?.placa ?? ''), v?.vencRevision),
      porVencer('Mantenimiento de ' + (v?.placa ?? ''), v?.proxMantenimiento, 7)
    ];
    return docs.filter((d): d is Vencimiento => !!d);
  });

  jornadaPendiente = computed<'inicio' | 'cierre' | null>(() => {
    const d = this.delDia();
    if (!d.total || !this.vehiculo()?.hoy) return null;
    if (!d.jornada) return 'inicio';
    if (d.jornada.kmFinal == null && d.hechos === d.total) return 'cierre';
    return null;
  });

  indice(t: TrasladoConductor) {
    if (t.estado === 'FINALIZADO') return 4;
    if (t.estado === 'EN_RUTA') return 3;
    if (t.estado === 'EMBARQUE') return t.llegadaRecojo ? 2 : 1;
    return 0;
  }

  accion(t: TrasladoConductor): Accion | null {
    if (t.estado === 'ASIGNADO') {
      const futuro = t.horaSalida.slice(0, 10) > hoy();
      return { texto: 'Iniciar traslado', ayuda: 'Sales hacia el primer recojo', icono: 'truck', hacer: 'EMBARQUE',
        bloqueo: futuro ? 'Se inicia el mismo día del traslado' : null };
    }
    if (t.estado === 'EMBARQUE' && !t.llegadaRecojo) return { texto: 'Llegué al recojo', ayuda: 'Avisa que ya estás en el punto', icono: 'map-pin', hacer: 'LLEGADA', bloqueo: null };
    if (t.estado === 'EMBARQUE') return { texto: 'Pasajeros a bordo', ayuda: 'Salen hacia el destino', icono: 'users', hacer: 'EN_RUTA', bloqueo: null };
    if (t.estado === 'EN_RUTA') return { texto: 'Finalizar traslado', ayuda: 'Llegaron al destino', icono: 'check', hacer: 'FINALIZADO', bloqueo: null };
    return null;
  }

  private reemplazar(n: TrasladoConductor) {
    this.lista.set(this.lista().map(x => x.operacionId === n.operacionId ? n : x));
    const d = { ...this.datos, traslados: this.lista() };
    this.campo.actualizarCache('resumen', d);
    this.cambio.emit(d);
  }

  async avanzar(t: TrasladoConductor) {
    const a = this.accion(t);
    if (!a || a.bloqueo || this.enviando()) return;
    if (a.hacer === 'EN_RUTA' && this.abierto() === t.operacionId && this.aBordo() < this.abordaje().length
      && !(await this.alerts.confirm(`Solo ${this.aBordo()} de ${this.abordaje().length} pasajeros están marcados a bordo. ¿Salir igual?`, t.codigoOperacion, 'Salir'))) return;
    if (a.hacer === 'FINALIZADO' && !(await this.alerts.confirm('El traslado llegó a su destino.', t.codigoOperacion, 'Finalizar'))) return;
    this.enviando.set(t.operacionId);
    const peticion = a.hacer === 'LLEGADA' ? this.campo.llegueRecojo(t.operacionId) : this.campo.avanzar(t.operacionId, a.hacer);
    peticion.subscribe({
      next: n => {
        this.enviando.set(null);
        if (n) { this.reemplazar(n); this.alerts.toast(this.pasos[this.indice(n)]); return; }
        const ahora = new Date().toISOString().slice(0, 19);
        this.reemplazar(a.hacer === 'LLEGADA' ? { ...t, llegadaRecojo: ahora }
          : { ...t, estado: a.hacer, inicioReal: a.hacer === 'EMBARQUE' ? ahora : t.inicioReal, finReal: a.hacer === 'FINALIZADO' ? ahora : t.finReal });
        this.alerts.toast('Guardado sin señal: se enviará al volver la conexión', 'info');
      },
      error: e => { this.enviando.set(null); this.alerts.error(mensajeError(e)); }
    });
  }

  aBordo = computed(() => this.abordaje().filter(p => p.abordo === 1).length);

  detalle(t: TrasladoConductor) {
    if (this.abierto() === t.operacionId) { this.abierto.set(null); return; }
    this.abierto.set(t.operacionId);
    this.recojos.set([]);
    this.abordaje.set([]);
    if (!t.salidaId) return;
    this.cargandoDetalle.set(true);
    let faltan = 2;
    const listo = () => { if (--faltan === 0) this.cargandoDetalle.set(false); };
    this.campo.recojos(t.salidaId).subscribe({ next: r => { this.recojos.set(r); listo(); }, error: () => listo() });
    this.campo.pasajeros(t.operacionId).subscribe({ next: p => { this.abordaje.set(p); listo(); }, error: () => listo() });
  }

  puedeMarcar(t: TrasladoConductor) { return t.estado === 'ASIGNADO' || t.estado === 'EMBARQUE' || t.estado === 'EN_RUTA'; }

  marcar(t: TrasladoConductor, p: PasajeroTraslado) {
    if (!this.puedeMarcar(t) || this.marcando()) return;
    const abordo = p.abordo !== 1;
    this.marcando.set(p.pasajeroId);
    this.abordaje.set(this.abordaje().map(x => x.pasajeroId === p.pasajeroId ? { ...x, abordo: abordo ? 1 : 0 } : x));
    this.campo.actualizarCache('pasajeros-' + t.operacionId, this.abordaje());
    this.campo.abordaje(t.operacionId, p.pasajeroId, abordo).subscribe({
      next: n => { this.marcando.set(null); this.reemplazar(n ?? { ...t, abordados: this.aBordo() }); },
      error: e => {
        this.marcando.set(null);
        this.abordaje.set(this.abordaje().map(x => x.pasajeroId === p.pasajeroId ? { ...x, abordo: abordo ? 0 : 1 } : x));
        this.alerts.error(mensajeError(e));
      }
    });
  }

  pasajerosDe(r: RecojoCampo) { return this.abordaje().filter(p => p.codigoReserva === r.codigoReserva); }

  reportar(e: { tipo: TipoIncidencia; descripcion: string }) {
    const t = this.novedadDe();
    if (!t) return;
    this.enviando.set(-1);
    this.campo.reportar({ operacionId: t.operacionId, tipo: e.tipo, descripcion: e.descripcion }).subscribe({
      next: r => {
        this.enviando.set(null);
        this.novedadDe.set(null);
        this.alerts.toast(r ? 'Novedad enviada a la agencia' : 'Novedad guardada: se enviará al volver la señal', r ? 'success' : 'info');
      },
      error: err => { this.enviando.set(null); this.alerts.error(mensajeError(err)); }
    });
  }

  abrirCartel(t: TrasladoConductor) {
    const mostrar = (nombres: string[]) => {
      this.cartel.set({ nombres: nombres.length ? nombres : ['Kampu Tours'], paquete: t.paqueteNombre });
      try { document.documentElement.requestFullscreen?.().catch(() => undefined); } catch {  }
    };
    if (!t.salidaId) { mostrar([]); return; }
    this.campo.recojos(t.salidaId).subscribe({
      next: r => mostrar([...new Set(r.map(x => x.titular))].slice(0, 6)),
      error: () => mostrar([])
    });
  }
  cerrarCartel() {
    this.cartel.set(null);
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined); } catch {  }
  }
}
