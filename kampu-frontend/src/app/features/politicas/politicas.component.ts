import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { API } from '../../core/utils/api';
import { PortalHeaderComponent } from '../portal/portal-header.component';
import { Contacto } from '../landing/landing.models';

type Tipo = 'terminos' | 'privacidad' | 'reembolsos';

@Component({
  selector: 'app-politicas',
  standalone: true,
  imports: [RouterLink, PortalHeaderComponent],
  styles: [`
    .doc h2 { margin-top: 2rem; font-size: 1.15rem; font-weight: 600; color: #18181b; }
    .doc p, .doc li { margin-top: .6rem; font-size: 15px; line-height: 1.75; color: #3f3f46; }
    .doc ul { margin-top: .4rem; padding-left: 1.25rem; list-style: disc; }
    .doc a { color: #3F4C18; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  `],
  template: `
    <div class="min-h-screen">
      <app-portal-header />
      <main class="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <nav class="flex flex-wrap gap-2" aria-label="Políticas">
          @for (t of tipos; track t.id) {
            <a [routerLink]="['/politicas', t.id]" class="btn-sm" [class.btn-dark]="tipo() === t.id" [class.btn-light]="tipo() !== t.id"
               [attr.aria-current]="tipo() === t.id ? 'page' : null">{{ t.texto }}</a>
          }
        </nav>
        <article class="doc card mt-6 p-6 sm:p-10">
          <h1 class="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">{{ titulo() }}</h1>
          <p class="!mt-2 !text-sm !text-zinc-600">Última actualización: {{ actualizado }}</p>

          @switch (tipo()) {
            @case ('terminos') {
              <h2>1. Quiénes somos</h2>
              <p>Este sitio es operado por {{ empresa() }}, agencia de viajes y turismo{{ c().ciudad ? ' con oficina en ' + c().ciudad : '' }}. Puedes escribirnos a <a [href]="'mailto:' + c().email">{{ c().email }}</a>{{ c().telefono ? ' o llamarnos al ' + c().telefono : '' }}.</p>
              <h2>2. Uso del sitio</h2>
              <p>La información de tours, fechas, cupos y precios se muestra según los datos vigentes al momento de tu consulta. Podemos corregir errores evidentes de publicación; si afectan una reserva ya confirmada, te contactaremos antes de hacer cualquier cambio.</p>
              <h2>3. Cotizaciones</h2>
              <p>El precio de una cotización se calcula con las reglas vigentes del paquete y los servicios adicionales que elijas. Cada cotización tiene un código y una clave personales: no los compartas, porque permiten consultar y gestionar tu cotización y tu reserva.</p>
              <h2>4. Reservas</h2>
              <ul>
                <li>Las reservas están sujetas a la disponibilidad de cupos de cada salida.</li>
                <li>Una reserva queda confirmada cuando validamos el pago correspondiente.</li>
                <li>Debes registrar datos veraces de todos los pasajeros y viajar con un documento de identidad vigente.</li>
                <li>La agencia define el punto y la hora de recojo, que verás en el detalle de tu viaje.</li>
              </ul>
              <h2>5. Precios y pagos</h2>
              <p>Los precios se expresan en soles (S/) salvo que se indique otra moneda, e incluyen lo detallado en cada paquete. Los pagos que informes se validan con su número de operación; un pago que no podamos verificar no se considera recibido.</p>
              <h2>6. Cambios o cancelaciones por parte de la agencia</h2>
              <p>Si una salida no puede realizarse (por ejemplo, por no alcanzar el mínimo de pasajeros, por clima o por disposición de la autoridad), te avisaremos y te devolveremos lo pagado o te ofreceremos otra fecha si así lo prefieres.</p>
              <h2>7. Cancelaciones por parte del viajero</h2>
              <p>Se rigen por nuestra <a routerLink="/politicas/reembolsos">política de cancelaciones y reembolsos</a>.</p>
              <h2>8. Responsabilidades del viajero</h2>
              <p>Llegar puntual al punto de recojo, seguir las indicaciones del guía y del conductor, y avisarnos de cualquier condición de salud que debamos conocer para tu seguridad.</p>
              <h2>9. Reclamos</h2>
              <p>Si no estás conforme con nuestro servicio, escríbenos a <a [href]="'mailto:' + c().email">{{ c().email }}</a>. Atendemos los reclamos conforme al Código de Protección y Defensa del Consumidor (Ley N.º 29571).</p>
              <h2>10. Ley aplicable</h2>
              <p>Estos términos se rigen por las leyes de la República del Perú.</p>
            }
            @case ('privacidad') {
              <h2>1. Responsable</h2>
              <p>{{ empresa() }} es responsable del tratamiento de tus datos personales, conforme a la Ley N.º 29733, Ley de Protección de Datos Personales, y su reglamento. Contacto: <a [href]="'mailto:' + c().email">{{ c().email }}</a>.</p>
              <h2>2. Qué datos tratamos</h2>
              <ul>
                <li>Identificación y contacto: nombre, tipo y número de documento, correo y teléfono.</li>
                <li>Datos de los pasajeros que registres: nombre, documento, nacionalidad y fecha de nacimiento.</li>
                <li>Datos de tus cotizaciones, reservas y pagos (montos, medio de pago y número de operación).</li>
                <li>Registros de acceso a tu cuenta (inicios y cierres de sesión), por seguridad.</li>
              </ul>
              <h2>3. Para qué los usamos</h2>
              <ul>
                <li>Crear y gestionar tu cuenta, tus cotizaciones y tus reservas.</li>
                <li>Organizar tu viaje: traslados, guías, hospedaje y servicios contratados.</li>
                <li>Validar tus pagos y enviarte comunicaciones del servicio (confirmación de correo, boletas informativas, avisos de tu viaje).</li>
                <li>Verificar que el DNI ingresado al registrarte exista y coincida con tu nombre, mediante una consulta a los datos de RENIEC a través de un proveedor especializado.</li>
                <li>Publicar tu opinión sobre un viaje, solo si nos la envías y la aprobamos, mostrando únicamente tu primer nombre y la inicial de tu apellido.</li>
                <li>Cumplir obligaciones legales, tributarias y contables.</li>
              </ul>
              <h2>4. Con quién los compartimos</h2>
              <p>Solo con quienes necesitamos para prestarte el servicio: proveedores de transporte, hospedaje y guiado de tu viaje, y proveedores tecnológicos (envío de correos y verificación de identidad). No vendemos ni cedemos tus datos con fines comerciales.</p>
              <h2>5. Cuánto tiempo los conservamos</h2>
              <p>Mientras tu cuenta esté activa y, después, durante el plazo que exijan las normas tributarias y contables aplicables.</p>
              <h2>6. Tus derechos</h2>
              <p>Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición escribiendo a <a [href]="'mailto:' + c().email">{{ c().email }}</a>. Si consideras que no atendimos tu solicitud, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.</p>
              <h2>7. Seguridad</h2>
              <p>Guardamos las contraseñas cifradas, limitamos el acceso de nuestro personal según su función y registramos las operaciones sensibles para auditoría.</p>
              <h2>8. Menores de edad</h2>
              <p>Los datos de pasajeros menores de edad deben ser registrados por su padre, madre o tutor.</p>
            }
            @case ('reembolsos') {
              <h2>1. Si aún no pagaste</h2>
              <p>Puedes anular tu reserva al instante y sin costo desde tu cuenta, en el detalle de tu viaje.</p>
              <h2>2. Si ya pagaste</h2>
              <p>Envía una solicitud de anulación desde tu cuenta indicando el motivo. Nuestro equipo la revisa y te informa la decisión y el monto a devolver antes de procesarla.</p>
              <h2>3. Monto a devolver</h2>
              <p>Depende de la anticipación con la que solicites la anulación y de los costos que ya hayamos comprometido con terceros y que no sean reembolsables (por ejemplo, entradas, hospedaje o transporte).</p>
              <h2>4. Si la agencia cancela la salida</h2>
              <p>Te devolvemos el total que hayas pagado, o te ofrecemos otra fecha si así lo prefieres.</p>
              <h2>5. Cómo devolvemos</h2>
              <p>Por transferencia, Yape, Plin, efectivo en oficina, tarjeta o nota de crédito, según el medio con el que pagaste y lo que acordemos contigo. Te indicaremos el plazo al aprobar la devolución.</p>
              <h2>6. Pagos no verificados</h2>
              <p>Un pago informado que no podamos verificar con su número de operación no se considera recibido ni genera devolución.</p>
            }
          }
          <p class="!mt-10 !text-sm !text-zinc-600">¿Dudas? Escríbenos a <a [href]="'mailto:' + c().email">{{ c().email }}</a>.</p>
        </article>
      </main>
    </div>
  `
})
export class PoliticasComponent {
  private http = inject(HttpClient);
  private title = inject(Title);
  actualizado = '29 de noviembre de 2026';
  tipos: { id: Tipo; texto: string }[] = [
    { id: 'terminos', texto: 'Términos y condiciones' }, { id: 'privacidad', texto: 'Privacidad' }, { id: 'reembolsos', texto: 'Cancelaciones y reembolsos' }
  ];
  tipo = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => (['terminos', 'privacidad', 'reembolsos'].includes(p.get('tipo') ?? '')
    ? p.get('tipo') : 'terminos') as Tipo)), { initialValue: 'terminos' as Tipo });
  c = signal<Contacto>({ email: 'reservas@kampu.pe', telefono: '', ciudad: '' });
  titulo = computed(() => this.tipos.find(t => t.id === this.tipo())!.texto);
  empresa = computed(() => {
    const c = this.c();
    const nombre = c.razonSocial || 'Kampu Tours';
    return c.ruc ? `${nombre} (RUC ${c.ruc})` : nombre;
  });

  constructor() {
    this.http.get<Contacto>(`${API}/contacto`).subscribe({ next: c => this.c.set(c), error: () => {} });
    inject(ActivatedRoute).paramMap.subscribe(() => {
      queueMicrotask(() => this.title.setTitle(`${this.titulo()} — Kampu`));
      window.scrollTo({ top: 0 });
    });
  }
}
