import { Component, inject, Input, OnDestroy, OnInit, signal } from '@angular/core';
import { TranslatePipe } from '../shared/i18n/translate.pipe';
import { BookingAlertsService } from '../shared/services/booking-alerts.service';

/** Where booking alerts reach the provider: Telegram, this browser, sound. */
@Component({
  selector: 'app-booking-alerts-card',
  imports: [TranslatePipe],
  template: `
    @if (!(compact && allSet())) {
    <section
      class="rounded-xl border bg-white shadow-sm"
      [class]="allSet() ? 'border-gray-200' : 'border-amber-300'"
    >
      <div class="px-4 pt-4 pb-1">
        <div class="font-semibold text-sm text-gray-900">{{ 'alerts.title' | t }}</div>
        <div class="text-xs text-gray-500 mt-0.5">{{ 'alerts.subtitle' | t }}</div>
      </div>
      <div class="divide-y divide-gray-100">
        <!-- Telegram: reaches the provider with the panel and the app closed. -->
        @if (alerts.telegram()?.available !== false) {
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <span class="h-9 w-9 shrink-0 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="currentColor" class="h-5 w-5" aria-hidden="true">
                <path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2l-11 6.9-4.7-1.5c-1-.3-1-1 .2-1.5L20.5 3.4c.9-.3 1.6.2 1.4 1.2Z"></path>
              </svg>
            </span>
            <div class="flex-1 min-w-40">
              <div class="text-sm font-medium text-gray-900">{{ 'alerts.telegram' | t }}</div>
              <div class="text-xs text-gray-500">
                {{ (alerts.telegram()?.linked ? 'alerts.telegramOn' : 'alerts.telegramBody') | t }}
              </div>
            </div>
            @if (alerts.telegram()?.linked) {
              <span class="rounded-full bg-green-50 text-green-700 text-xs font-medium px-2 py-0.5">
                {{ 'alerts.connected' | t }}
              </span>
              <button
                type="button"
                class="text-xs text-gray-500 hover:text-red-600 cursor-pointer"
                [disabled]="busy()"
                (click)="disconnect()"
              >
                {{ 'alerts.turnOff' | t }}
              </button>
            } @else if (waiting()) {
              <span class="text-xs text-gray-500">{{ 'alerts.waitingTelegram' | t }}</span>
              <button
                type="button"
                class="text-xs text-blue-700 hover:underline cursor-pointer"
                (click)="connect()"
              >
                {{ 'alerts.openAgain' | t }}
              </button>
            } @else {
              <button
                type="button"
                class="rounded-md bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-700 cursor-pointer disabled:opacity-60"
                [disabled]="busy()"
                (click)="connect()"
              >
                {{ 'alerts.connect' | t }}
              </button>
            }
          </div>
        }

        <!-- Desktop notification while the tab is in the background. -->
        @if (alerts.desktop() !== 'unsupported') {
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <span class="h-9 w-9 shrink-0 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path>
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>
              </svg>
            </span>
            <div class="flex-1 min-w-40">
              <div class="text-sm font-medium text-gray-900">{{ 'alerts.desktop' | t }}</div>
              <div class="text-xs text-gray-500">
                {{
                  (alerts.desktop() === 'denied' ? 'alerts.desktopBlocked' : 'alerts.desktopBody') | t
                }}
              </div>
            </div>
            @if (alerts.desktop() === 'granted') {
              <span class="rounded-full bg-green-50 text-green-700 text-xs font-medium px-2 py-0.5">
                {{ 'alerts.enabled' | t }}
              </span>
            } @else if (alerts.desktop() === 'default') {
              <button
                type="button"
                class="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                (click)="alerts.requestDesktop()"
              >
                {{ 'alerts.enable' | t }}
              </button>
            }
          </div>
        }

        @if (!compact) {
          <div class="flex items-center gap-3 px-4 py-3">
            <span class="h-9 w-9 shrink-0 rounded-full bg-violet-50 text-violet-700 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" aria-hidden="true">
                <path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"></path>
                <path d="M16 9a5 5 0 0 1 0 6"></path>
              </svg>
            </span>
            <div class="flex-1">
              <div class="text-sm font-medium text-gray-900">{{ 'alerts.sound' | t }}</div>
              <div class="text-xs text-gray-500">{{ 'alerts.soundBody' | t }}</div>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="alerts.sound()"
              class="relative h-6 w-11 shrink-0 rounded-full border transition-colors cursor-pointer"
              [class]="alerts.sound() ? 'bg-blue-700 border-blue-700' : 'bg-gray-200 border-gray-300'"
              (click)="alerts.setSound(!alerts.sound())"
            >
              <span
                class="absolute top-0.5 left-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-transform"
                [class.translate-x-5]="alerts.sound()"
              ></span>
            </button>
          </div>
        }
      </div>
    </section>
    }
  `,
})
export class BookingAlertsCard implements OnInit, OnDestroy {
  /** On the Requests page only the missing channels are shown. */
  @Input() compact = false;

  readonly alerts = inject(BookingAlertsService);
  readonly busy = signal(false);
  readonly waiting = signal(false);
  private poll?: ReturnType<typeof setInterval>;
  private lastUrl?: string;

  ngOnInit() {
    this.alerts.loadTelegram().subscribe({ error: () => {} });
  }

  ngOnDestroy() {
    clearInterval(this.poll);
  }

  allSet(): boolean {
    const tg = this.alerts.telegram();
    const tgOk = !tg || !tg.available || tg.linked;
    const desk = this.alerts.desktop();
    return tgOk && (desk === 'granted' || desk === 'unsupported' || desk === 'denied');
  }

  connect() {
    if (this.waiting() && this.lastUrl) {
      window.open(this.lastUrl, '_blank');
      return;
    }
    // Opened before the request so popup blockers allow it.
    const tab = window.open('', '_blank');
    this.busy.set(true);
    this.alerts.telegramLink().subscribe({
      next: ({ url }) => {
        this.busy.set(false);
        this.lastUrl = url;
        if (tab) tab.location.href = url;
        else window.location.href = url;
        this.waitForLink();
      },
      error: () => {
        this.busy.set(false);
        tab?.close();
      },
    });
  }

  /** The user presses Start in Telegram: check back until the link shows up (15 min at most). */
  private waitForLink() {
    this.waiting.set(true);
    clearInterval(this.poll);
    let tries = 0;
    this.poll = setInterval(() => {
      if (++tries > 300) {
        clearInterval(this.poll);
        this.waiting.set(false);
        return;
      }
      this.alerts.loadTelegram().subscribe({
        next: (t) => {
          if (t.linked) {
            clearInterval(this.poll);
            this.waiting.set(false);
          }
        },
        error: () => {},
      });
    }, 3000);
  }

  disconnect() {
    this.busy.set(true);
    this.alerts.disableTelegram().subscribe({
      next: () => this.busy.set(false),
      error: () => this.busy.set(false),
    });
  }
}
