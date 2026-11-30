import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, firstValueFrom, map, Observable, of, tap, throwError } from 'rxjs';
import { AsistenciaSalida, Disponibilidad, EntradaDiario, EstadoAsistencia, EstadoCampo, Incidencia, MisAsignaciones, TransporteSalida, MiVehiculo, Notificacion, PasajeroTraslado, RecojoCampo, TipoIncidencia, TrasladoConductor } from '../models';
import { API, mensajeError } from '../utils/api';

export interface Pendiente {
  id: string;
  metodo: 'POST' | 'PUT' | 'DELETE';
  url: string;
  cuerpo: unknown;
  descripcion: string;
  creado: string;
}

const CLAVE_COLA = 'kampu.campo.cola';
const PREFIJO_CACHE = 'kampu.campo.cache.';

function leer<T>(clave: string): T | null {
  try {
    const v = localStorage.getItem(clave);
    return v ? JSON.parse(v) as T : null;
  } catch { return null; }
}
function escribir(clave: string, valor: unknown) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch {  }
}

@Injectable({ providedIn: 'root' })
export class CampoService {
  private http = inject(HttpClient);
  private url = `${API}/mis-asignaciones`;

  enLinea = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  pendientes = signal<Pendiente[]>(leer<Pendiente[]>(CLAVE_COLA) ?? []);
  datosDe = signal<string | null>(null);
  sincronizando = signal(false);
  erroresSync = signal<string[]>([]);

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => { this.enLinea.set(true); this.sincronizar(); });
    window.addEventListener('offline', () => this.enLinea.set(false));
    if (this.enLinea() && this.pendientes().length) setTimeout(() => this.sincronizar(), 1500);
  }

  private sinRed(e: unknown) { return e instanceof HttpErrorResponse && e.status === 0; }

  private conCache<T>(clave: string, peticion: Observable<T>): Observable<T> {
    return peticion.pipe(
      tap(d => { escribir(PREFIJO_CACHE + clave, { fecha: new Date().toISOString(), datos: d }); this.enLinea.set(true); this.datosDe.set(null); }),
      catchError(e => {
        const guardado = leer<{ fecha: string; datos: T }>(PREFIJO_CACHE + clave);
        if (this.sinRed(e) && guardado) {
          this.enLinea.set(false);
          this.datosDe.set(guardado.fecha);
          return of(guardado.datos);
        }
        return throwError(() => e);
      })
    );
  }

  actualizarCache<T>(clave: string, datos: T) {
    escribir(PREFIJO_CACHE + clave, { fecha: leer<{ fecha: string }>(PREFIJO_CACHE + clave)?.fecha ?? new Date().toISOString(), datos });
  }

  private enviar<T>(metodo: Pendiente['metodo'], url: string, cuerpo: unknown, descripcion: string): Observable<T | null> {
    const peticion = metodo === 'POST' ? this.http.post<T>(url, cuerpo) : metodo === 'PUT' ? this.http.put<T>(url, cuerpo) : this.http.delete<T>(url);
    return peticion.pipe(
      tap(() => { if (!this.enLinea()) { this.enLinea.set(true); this.sincronizar(); } }),
      catchError(e => {
        if (!this.sinRed(e)) return throwError(() => e);
        this.enLinea.set(false);
        this.encolar({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 7), metodo, url, cuerpo, descripcion, creado: new Date().toISOString() });
        return of(null);
      })
    );
  }

  private encolar(p: Pendiente) {
    const cola = [...this.pendientes(), p];
    this.pendientes.set(cola);
    escribir(CLAVE_COLA, cola);
  }

  async sincronizar() {
    if (this.sincronizando() || !this.pendientes().length) return;
    this.sincronizando.set(true);
    const errores: string[] = [];
    try {
      while (this.pendientes().length) {
        const p = this.pendientes()[0];
        try {
          const peticion = p.metodo === 'POST' ? this.http.post(p.url, p.cuerpo) : p.metodo === 'PUT' ? this.http.put(p.url, p.cuerpo) : this.http.delete(p.url);
          await firstValueFrom(peticion);
        } catch (e) {
          if (this.sinRed(e)) { this.enLinea.set(false); break; }
          errores.push(`${p.descripcion}: ${mensajeError(e)}`);
        }
        const resto = this.pendientes().slice(1);
        this.pendientes.set(resto);
        escribir(CLAVE_COLA, resto);
      }
    } finally {
      this.sincronizando.set(false);
      if (errores.length) this.erroresSync.set(errores);
    }
  }

  resumen(): Observable<MisAsignaciones> {
    return this.conCache('resumen', this.http.get<MisAsignaciones>(this.url));
  }

  avanzar(operacionId: number, estado: 'EMBARQUE' | 'EN_RUTA' | 'FINALIZADO'): Observable<TrasladoConductor | null> {
    return this.enviar<TrasladoConductor>('POST', `${this.url}/traslados/${operacionId}/estado`, { estado }, 'Cambio de estado del traslado');
  }
  llegueRecojo(operacionId: number): Observable<TrasladoConductor | null> {
    return this.enviar<TrasladoConductor>('POST', `${this.url}/traslados/${operacionId}/llegada-recojo`, {}, 'Llegada al recojo');
  }
  pasajeros(operacionId: number): Observable<PasajeroTraslado[]> {
    return this.conCache('pasajeros-' + operacionId, this.http.get<PasajeroTraslado[]>(`${this.url}/traslados/${operacionId}/pasajeros`));
  }
  abordaje(operacionId: number, pasajeroId: number, abordo: boolean): Observable<TrasladoConductor | null> {
    return this.enviar<TrasladoConductor>('PUT', `${this.url}/traslados/${operacionId}/pasajeros/${pasajeroId}`, { abordo }, 'Check-in de pasajero');
  }
  recojos(salidaId: number): Observable<RecojoCampo[]> {
    return this.conCache('recojos-' + salidaId, this.http.get<RecojoCampo[]>(`${this.url}/salidas/${salidaId}/recojos`));
  }

  transporte(salidaId: number): Observable<TransporteSalida[]> {
    return this.conCache('transporte-' + salidaId, this.http.get<TransporteSalida[]>(`${this.url}/salidas/${salidaId}/transporte`));
  }
  asistencia(salidaId: number): Observable<AsistenciaSalida> {
    return this.conCache('asistencia-' + salidaId, this.http.get<AsistenciaSalida>(`${this.url}/salidas/${salidaId}/asistencia`));
  }
  itinerario<T>(paqueteId: number, peticion: Observable<T>): Observable<T> {
    return this.conCache('itinerario-' + paqueteId, peticion);
  }
  marcarAsistencia(salidaId: number, pasajeroId: number, dia: number, estado: EstadoAsistencia | null): Observable<void | null> {
    return this.enviar<void>('PUT', `${this.url}/salidas/${salidaId}/asistencia`, { pasajeroId, dia, estado }, 'Asistencia');
  }
  estadoSalida(salidaId: number, estado: EstadoCampo, observacion = ''): Observable<MisAsignaciones['salidas'][number] | null> {
    return this.enviar<MisAsignaciones['salidas'][number]>('POST', `${this.url}/salidas/${salidaId}/estado`, { estado, observacion }, 'Avance del tour');
  }
  checklist(salidaId: number, items: string): Observable<MisAsignaciones['salidas'][number] | null> {
    return this.enviar<MisAsignaciones['salidas'][number]>('PUT', `${this.url}/salidas/${salidaId}/checklist`, { items }, 'Checklist de inicio');
  }
  cerrarDia(salidaId: number, dia: number, observacion = ''): Observable<MisAsignaciones['salidas'][number] | null> {
    return this.enviar<MisAsignaciones['salidas'][number]>('POST', `${this.url}/salidas/${salidaId}/cerrar-dia`, { dia, observacion }, `Cierre del día ${dia}`);
  }
  diario(salidaId: number): Observable<EntradaDiario[]> {
    return this.conCache('diario-' + salidaId, this.http.get<EntradaDiario[]>(`${this.url}/salidas/${salidaId}/diario`));
  }
  agregarNota(salidaId: number, d: { dia: number; tipo: 'NOTA' | 'GASTO'; descripcion: string; monto: number | null }): Observable<{ entradaId: number } | null> {
    return this.enviar<{ entradaId: number }>('POST', `${this.url}/salidas/${salidaId}/diario`, d, d.tipo === 'GASTO' ? 'Gasto del día' : 'Nota del día');
  }
  quitarNota(entradaId: number): Observable<void | null> {
    return this.enviar<void>('DELETE', `${this.url}/diario/${entradaId}`, null, 'Quitar nota');
  }
  manifiestoPdf(salidaId: number): Observable<Blob> {
    return this.http.get(`${this.url}/salidas/${salidaId}/manifiesto.pdf`, { responseType: 'blob' });
  }
  historialTours(desde?: string, hasta?: string): Observable<MisAsignaciones['salidas']> {
    const params: { [k: string]: string } = {};
    if (desde) params['desde'] = desde;
    if (hasta) params['hasta'] = hasta;
    return this.http.get<MisAsignaciones['salidas']>(`${this.url}/historial-tours`, { params });
  }
  certificaciones(): Observable<{ carneGuia: string | null; vencCarne: string | null; idiomas: string | null }> {
    return this.http.get<{ carneGuia: string | null; vencCarne: string | null; idiomas: string | null }>(`${this.url}/certificaciones`);
  }
  guardarCertificaciones(d: { carneGuia: string; vencCarne: string | null; idiomas: string }) {
    return this.http.put<{ carneGuia: string | null; vencCarne: string | null; idiomas: string | null }>(`${this.url}/certificaciones`, d);
  }

  historial(f: { desde?: string; hasta?: string; ruta?: string; placa?: string }): Observable<TrasladoConductor[]> {
    const params: { [k: string]: string } = {};
    for (const [k, v] of Object.entries(f)) if (v) params[k] = v;
    return this.http.get<TrasladoConductor[]>(`${this.url}/historial`, { params });
  }

  vehiculo(): Observable<MiVehiculo> { return this.conCache('vehiculo', this.http.get<MiVehiculo>(`${this.url}/vehiculo`)); }
  jornada(vehiculoId: number, d: { kmInicial: number | null; combustibleInicial: string; kmFinal: number | null; combustibleFinal: string; observaciones: string }): Observable<MiVehiculo> {
    return this.http.put<MiVehiculo>(`${this.url}/vehiculo/${vehiculoId}/jornada`, d);
  }

  misIncidencias(): Observable<Incidencia[]> { return this.http.get<Incidencia[]>(`${this.url}/incidencias`); }
  reportar(d: { operacionId: number | null; salidaId?: number | null; tipo: TipoIncidencia; descripcion: string }): Observable<{ incidenciaId: number } | null> {
    return this.enviar<{ incidenciaId: number }>('POST', `${this.url}/incidencias`, d, 'Novedad');
  }

  disponibilidad(desde: string, hasta: string): Observable<Disponibilidad> {
    return this.http.get<Disponibilidad>(`${this.url}/disponibilidad`, { params: { desde, hasta } });
  }
  bloquear(d: { inicio: string; fin: string; motivo: string }): Observable<{ bloqueoId: number }> {
    return this.http.post<{ bloqueoId: number }>(`${this.url}/bloqueos`, d);
  }
  desbloquear(bloqueoId: number): Observable<void> { return this.http.delete<void>(`${this.url}/bloqueos/${bloqueoId}`); }

  incidencias(): Observable<Incidencia[]> { return this.http.get<Incidencia[]>(`${API}/incidencias`); }
  atender(incidenciaId: number, respuesta: string): Observable<void> {
    return this.http.post<void>(`${API}/incidencias/${incidenciaId}/atender`, { respuesta });
  }

  notificaciones(): Observable<Notificacion[]> { return this.http.get<Notificacion[]>(`${API}/notificaciones`); }
  marcarLeidas(): Observable<void> { return this.http.post<void>(`${API}/notificaciones/leidas`, {}); }
  contacto(): Observable<{ telefono: string; email: string }> {
    return this.conCache('contacto', this.http.get<{ telefono: string; email: string }>(`${API}/contacto`)).pipe(map(c => c));
  }
}
