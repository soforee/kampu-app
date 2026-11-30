import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AlertasService } from '../core/services/alertas.service';
import { AuthService } from '../core/services/auth.service';
import { TourStore } from '../core/services/tour-store.service';
import { AlertService } from '../core/services/alert.service';
import { NotificacionesService } from '../core/services/notificaciones.service';
import { IconComponent } from '../shared/icon.component';
import { LogoComponent } from '../shared/logo.component';
import { etiqueta } from '../core/utils/etiquetas';
import { Permiso } from '../core/models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.css'
})
export class ShellComponent {
  auth = inject(AuthService);
  private store = inject(TourStore);
  private router = inject(Router);
  private alerts = inject(AlertService);
  private avisos = inject(AlertasService);

  abierto = signal(false);
  compacto = signal(this.leerPreferencia());
  desplegado = signal<string | null>(null);
  consulta = signal('');
  alertas = this.avisos.lista;
  private campana = inject(NotificacionesService);
  notificaciones = this.campana.lista;
  sinLeer = this.campana.sinLeer;
  totalAvisos = computed(() => this.alertas().length + this.sinLeer());

  private url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });

  private todo: { ruta: string; texto: string; icono: string; grupo: string; permiso?: Permiso; rol?: string }[] = [
    { ruta: '/mis-asignaciones', texto: 'Mis asignaciones', icono: 'flag', grupo: 'Mi trabajo', permiso: 'VER_ASIGNACIONES_PROPIAS' },
    { ruta: '/historial-viajes', texto: 'Historial de viajes', icono: 'clock', grupo: 'Mi trabajo', permiso: 'VER_ASIGNACIONES_PROPIAS', rol: 'CONDUCTOR' },
    { ruta: '/historial-tours', texto: 'Historial de tours', icono: 'clock', grupo: 'Mi trabajo', permiso: 'VER_ASIGNACIONES_PROPIAS', rol: 'GUIA' },
    { ruta: '/mi-vehiculo', texto: 'Mi vehículo', icono: 'truck', grupo: 'Mi trabajo', permiso: 'VER_ASIGNACIONES_PROPIAS', rol: 'CONDUCTOR' },
    { ruta: '/mis-novedades', texto: 'Mis novedades', icono: 'alert', grupo: 'Mi trabajo', permiso: 'VER_ASIGNACIONES_PROPIAS' },
    { ruta: '/disponibilidad', texto: 'Disponibilidad', icono: 'calendar', grupo: 'Mi trabajo', permiso: 'VER_ASIGNACIONES_PROPIAS' },
    { ruta: '/dashboard', texto: 'Panel', icono: 'chart', grupo: 'Operación', permiso: 'VER_RESUMEN' },
    { ruta: '/cotizaciones', texto: 'Cotizaciones', icono: 'inbox', grupo: 'Operación', permiso: 'VER_COTIZACIONES' },
    { ruta: '/reservas', texto: 'Reservas', icono: 'ticket', grupo: 'Operación', permiso: 'VER_RESERVAS' },
    { ruta: '/salidas', texto: 'Salidas', icono: 'calendar', grupo: 'Operación', permiso: 'VER_RESUMEN' },
    { ruta: '/operaciones', texto: 'Tráfico', icono: 'truck', grupo: 'Operación', permiso: 'VER_OPERACIONES' },
    { ruta: '/novedades', texto: 'Novedades en ruta', icono: 'alert', grupo: 'Operación', permiso: 'VER_OPERACIONES' },
    { ruta: '/paquetes', texto: 'Paquetes', icono: 'package', grupo: 'Catálogo', permiso: 'GESTIONAR_CATALOGO' },
    { ruta: '/servicios-adicionales', texto: 'Adicionales', icono: 'tag', grupo: 'Catálogo', permiso: 'GESTIONAR_CATALOGO' },
    { ruta: '/pagos', texto: 'Pagos', icono: 'card', grupo: 'Finanzas', permiso: 'VER_MONTOS' },
    { ruta: '/reportes', texto: 'Reportes', icono: 'chart', grupo: 'Finanzas', permiso: 'VER_MONTOS' },
    { ruta: '/clientes', texto: 'Clientes', icono: 'users', grupo: 'Directorio', permiso: 'VER_CLIENTES' },
    { ruta: '/personal', texto: 'Personal', icono: 'id', grupo: 'Directorio', permiso: 'VER_LOGISTICA' },
    { ruta: '/vehiculos', texto: 'Vehículos', icono: 'truck', grupo: 'Directorio', permiso: 'VER_LOGISTICA' },
    { ruta: '/proveedores', texto: 'Proveedores', icono: 'map-pin', grupo: 'Directorio', permiso: 'VER_LOGISTICA' },
    { ruta: '/usuarios', texto: 'Usuarios', icono: 'lock', grupo: 'Administración', permiso: 'GESTIONAR_USUARIOS' },
    { ruta: '/resenas', texto: 'Reseñas', icono: 'sparkles', grupo: 'Administración', permiso: 'MODERAR_RESENAS' },
    { ruta: '/auditoria', texto: 'Auditoría', icono: 'file-text', grupo: 'Administración', permiso: 'VER_AUDITORIA' }
  ];
  menu = computed(() => this.todo.filter(m => (!m.permiso || this.auth.puede(m.permiso)) && (!m.rol || m.rol === this.auth.rol())));
  grupos = computed(() => {
    const lista: { nombre: string; items: ReturnType<ShellComponent['menu']> }[] = [];
    for (const item of this.menu()) {
      const g = lista.find(x => x.nombre === item.grupo);
      if (g) g.items.push(item); else lista.push({ nombre: item.grupo, items: [item] });
    }
    return lista;
  });
  seccion = computed(() => this.url().startsWith('/mi-perfil') ? { ruta: '/mi-perfil', texto: 'Mi perfil', icono: 'user', grupo: '' }
    : this.todo.find(m => this.url().startsWith(m.ruta)) ?? this.todo.find(m => m.ruta === '/dashboard')!);

  resultados = computed(() => {
    const q = this.consulta().trim().toLowerCase();
    if (q.length < 2) return [];
    const r: { tipo: string; icono: string; texto: string; detalle: string; ruta: (string | number)[] }[] = [];
    const tiene = (...t: (string | null | undefined)[]) => t.some(x => (x ?? '').toLowerCase().includes(q));
    if (this.auth.puede('VER_RESERVAS')) {
      for (const x of this.store.reservas()) {
        const codigo = this.store.codigoReserva(x.reservaId), cliente = this.store.nombreCliente(x);
        if (tiene(codigo, cliente)) r.push({ tipo: 'Reserva', icono: 'ticket', texto: codigo + ' · ' + cliente, detalle: this.store.getPaquete(this.store.getSalida(x.salidaId)?.paqueteId)?.nombre ?? '', ruta: ['/reservas', x.reservaId] });
      }
    }
    if (this.auth.puede('VER_CLIENTES')) {
      for (const c of this.store.clientes()) {
        if (tiene(c.nombreCompleto, c.numeroDocumento, c.email)) r.push({ tipo: 'Cliente', icono: 'users', texto: c.nombreCompleto, detalle: c.tipoDocumento + ' ' + c.numeroDocumento, ruta: ['/clientes'] });
      }
    }
    if (this.auth.puede('VER_RESUMEN')) {
      for (const x of this.store.salidas()) {
        const nombre = this.store.getPaquete(x.paqueteId)?.nombre ?? '';
        if (tiene(nombre)) r.push({ tipo: 'Salida', icono: 'calendar', texto: nombre, detalle: x.fechaInicio, ruta: ['/salidas', x.salidaId] });
      }
    }
    return r.slice(0, 8);
  });

  irA(ruta: (string | number)[]) {
    this.desplegado.set(null);
    this.consulta.set('');
    this.router.navigate(ruta);
  }

  alternar(panel: string) {
    this.desplegado.set(this.desplegado() === panel ? null : panel);
    if (panel === 'avisos' && this.desplegado() === 'avisos') this.campana.marcarLeidas();
  }

  iconoAviso(tipo: string) {
    return ({ ASIGNACION: 'truck', REASIGNACION: 'x', HORARIO: 'clock', CANCELACION: 'x-circle', RECOJO: 'map-pin',
      INCIDENCIA: 'alert', INCIDENCIA_ATENDIDA: 'check-circle' } as { [t: string]: string })[tipo] ?? 'bell';
  }
  hace(fecha: string) {
    const min = Math.round((Date.now() - new Date(fecha).getTime()) / 60000);
    if (min < 1) return 'ahora';
    if (min < 60) return `hace ${min} min`;
    if (min < 1440) return `hace ${Math.round(min / 60)} h`;
    return new Date(fecha).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
  }

  abrirAviso(n: { operacionId: number | null; incidenciaId: number | null; tipo: string }) {
    const campo = this.auth.esCampo();
    const ruta = n.incidenciaId ? [campo ? '/mis-novedades' : '/novedades'] : [campo ? '/mis-asignaciones' : '/operaciones'];
    this.irA(ruta);
  }

  clicFuera(e: MouseEvent) {
    if (!(e.target as HTMLElement).closest('[data-barra]')) this.desplegado.set(null);
  }
  rolTexto = computed(() => etiqueta(this.auth.rol()));

  pendientes = computed(() => this.store.reservas().filter(r => r.estadoReserva === 'PENDIENTE').length);
  iniciales = computed(() => {
    const u = this.auth.usuario();
    const partes = (u?.nombre || u?.username || '?').trim().split(/\s+/);
    return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[1][0] : (partes[0]?.[1] ?? ''))).toUpperCase();
  });

  constructor() {
    if (!this.auth.autenticado()) {
      this.router.navigate(['/login']);
      return;
    }
    this.cargarDatos();
    this.campana.iniciar();
  }

  private cargarDatos() {
    this.store.cargar(true, error => {
      if (error && this.auth.autenticado() && !this.auth.esCampo()) this.alerts.error(error, 'No se pudieron cargar los datos');
    });
  }

  tip = signal<{ texto: string; top: number } | null>(null);
  mostrarTip(texto: string, e: Event) {
    if (!this.compacto() || window.innerWidth < 1024) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.tip.set({ texto, top: Math.round(r.top + r.height / 2) });
  }

  alternarMenu() {
    this.tip.set(null);
    this.compacto.set(!this.compacto());
    try { localStorage.setItem('kampu.menuCompacto', this.compacto() ? '1' : '0'); } catch {  }
  }

  private leerPreferencia() {
    try { return localStorage.getItem('kampu.menuCompacto') === '1'; } catch { return false; }
  }

  async salir() {
    if (await this.alerts.confirm('Se cerrará tu sesión actual.', 'Cerrar sesión', 'Cerrar sesión')) {
      this.auth.logout();
      this.campana.detener();
      this.store.limpiar();
      this.router.navigate(['/login']);
    }
  }
}
