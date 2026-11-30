import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { Observable, tap } from 'rxjs';
import { EnvironmentTs } from '../../environments/environment';
import { AuthService } from '../../account/auth.service';
import { I18nService } from '../i18n/i18n.service';
import { TranslationKey } from '../i18n/translations';
import { Booking, BookingService } from './booking.service';
import { SseService } from './sse.service';

const EVENT_URL = `${EnvironmentTs.URL}/api/event`;
const SOUND_KEY = 'simsim.alerts.sound';

export interface TelegramAlerts {
  available: boolean;
  linked: boolean;
}

/** Booking changes the signed-in user should hear about, and how they are worded. */
const AGENT_TYPES: Partial<Record<string, TranslationKey>> = {
  REQUESTED: 'alerts.requested',
  CANCELLED: 'alerts.cancelled',
  REMIND_PENDING: 'alerts.remindPending',
  REMIND_UPCOMING: 'alerts.remindUpcoming',
};

/**
 * Every cheap way the panel can tell a provider about a booking: a toast and a sound in the open
 * tab, a desktop notification when the tab is in the background, the waiting count in the tab
 * title, and (while the panel is closed) the Telegram bot, which this service connects.
 */
@Injectable({ providedIn: 'root' })
export class BookingAlertsService {
  private http = inject(HttpClient);
  private sse = inject(SseService);
  private auth = inject(AuthService);
  private bookings = inject(BookingService);
  private toastr = inject(ToastrService);
  private i18n = inject(I18nService);
  private router = inject(Router);

  readonly sound = signal(localStorage.getItem(SOUND_KEY) !== 'off');
  readonly desktop = signal<NotificationPermission | 'unsupported'>(
    'Notification' in window ? Notification.permission : 'unsupported',
  );
  readonly telegram = signal<TelegramAlerts | null>(null);

  private started = false;
  private baseTitle = document.title;
  private audio?: AudioContext;

  constructor() {
    // "(2) SimSim" in the tab strip while requests wait for an answer.
    effect(() => {
      const n = this.bookings.pendingCount();
      document.title = n > 0 ? `(${n}) ${this.baseTitle}` : this.baseTitle;
    });
  }

  /** Called once by the panel layout; safe to call again. */
  start() {
    if (this.started) return;
    this.started = true;
    this.baseTitle = document.title.replace(/^\(\d+\)\s*/, '');
    this.sse.booking$.subscribe((raw) => this.onEvent(raw));
  }

  private onEvent(raw: string) {
    let event: { type?: string; booking?: Booking };
    try {
      event = JSON.parse(raw);
    } catch {
      return;
    }
    const b = event.booking;
    const key = event.type ? AGENT_TYPES[event.type] : undefined;
    const me = this.auth.getUserDataFromStorage()?.id;
    this.bookings.refreshPendingCount();
    // The same stream also carries the user's own bookings as a client: only the provider side here.
    if (!b || !key || (me != null && b.agentId !== me)) return;

    const title = this.i18n.t(key);
    const body = [b.listingTitle, this.when(b), b.clientName || b.clientPhone]
      .filter(Boolean)
      .join(' · ');
    this.toastr.info(body, title, { timeOut: 10000, closeButton: true }).onTap.subscribe(() =>
      this.router.navigate(['/bookings']),
    );
    this.beep();
    this.desktopNotify(title, body, `booking-${b.id}-${event.type}`);
  }

  // ---------------------------------------------------------------- desktop notifications

  requestDesktop() {
    if (!('Notification' in window)) return;
    Notification.requestPermission().then((p) => {
      this.desktop.set(p);
      if (p === 'granted') this.desktopNotify(this.i18n.t('alerts.desktopOn'), '', 'test', true);
    });
  }

  private desktopNotify(title: string, body: string, tag: string, force = false) {
    if (this.desktop() !== 'granted') return;
    // An open, visible tab already shows the toast.
    if (!force && document.visibilityState === 'visible') return;
    try {
      const n = new Notification(title, { body, tag, icon: '/favicon.ico' });
      n.onclick = () => {
        window.focus();
        this.router.navigate(['/bookings']);
        n.close();
      };
    } catch {
      // Some mobile browsers only allow notifications from a service worker.
    }
  }

  // ---------------------------------------------------------------- sound

  setSound(on: boolean) {
    this.sound.set(on);
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    if (on) this.beep();
  }

  /** Two short tones, made on the fly: no audio file to load. */
  private beep() {
    if (!this.sound()) return;
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      [0, 0.18].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = i ? 1046 : 784;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.17);
      });
    } catch {
      // Audio blocked until the user interacts with the page.
    }
  }

  // ---------------------------------------------------------------- Telegram

  loadTelegram(): Observable<TelegramAlerts> {
    return this.http
      .get<TelegramAlerts>(`${EVENT_URL}/telegram/booking-alerts`)
      .pipe(tap((t) => this.telegram.set(t)));
  }

  telegramLink(): Observable<{ url: string }> {
    return this.http.post<{ url: string }>(`${EVENT_URL}/telegram/booking-alerts/link`, {});
  }

  disableTelegram(): Observable<TelegramAlerts> {
    return this.http
      .delete<TelegramAlerts>(`${EVENT_URL}/telegram/booking-alerts`)
      .pipe(tap((t) => this.telegram.set(t)));
  }

  private when(b: Booking): string {
    return `${b.startAt.slice(8, 10)}.${b.startAt.slice(5, 7)} ${b.startAt.slice(11, 16)}`;
  }
}
