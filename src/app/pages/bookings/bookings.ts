import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { I18nService } from '../../shared/i18n/i18n.service';
import { TranslationKey } from '../../shared/i18n/translations';
import { Booking, BookingService, BookingStatus } from '../../shared/services/booking.service';
import { SseService } from '../../shared/services/sse.service';
import { BookingAlertsCard } from '../../components/booking-alerts-card';

const PAGE_SIZE = 20;
type View = 'upcoming' | 'history';

const LOCALES: Record<string, string> = { en: 'en-GB', uz: 'uz-Latn-UZ', ru: 'ru-RU' };

const STATUS_STYLE: Record<BookingStatus, { label: TranslationKey; cls: string }> = {
  PENDING: { label: 'booking.status.PENDING', cls: 'bg-amber-50 text-amber-700' },
  ACCEPTED: { label: 'booking.status.ACCEPTED', cls: 'bg-green-50 text-green-700' },
  REJECTED: { label: 'booking.status.REJECTED', cls: 'bg-red-50 text-red-700' },
  CANCELLED: { label: 'booking.status.CANCELLED', cls: 'bg-gray-100 text-gray-600' },
};

/** Appointment requests for the agent's services: the web twin of the app's "Requests" tab. */
@Component({
  selector: 'app-bookings',
  imports: [TranslatePipe, BookingAlertsCard],
  template: `
    <div class="mx-auto w-full max-w-3xl px-3 sm:px-8 py-5 sm:py-10">
      <section class="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 class="text-xl md:text-2xl text-black font-bold">{{ 'booking.requests' | t }}</h1>
          <span class="text-gray-600">{{ 'booking.requestsSubtitle' | t }}</span>
        </div>
        <button
          class="border border-gray-300 bg-white text-gray-700 shadow-sm py-2 px-4 rounded-md font-semibold hover:bg-gray-100 cursor-pointer text-sm"
          (click)="openServices()"
        >
          {{ 'booking.myServices' | t }}
        </button>
      </section>

      <div class="mb-4"><app-booking-alerts-card [compact]="true" /></div>

      <!-- Segmented control, as in the app. -->
      <div class="grid grid-cols-2 rounded-full border border-gray-300 bg-white p-0.5 mb-4 text-sm">
        @for (v of views; track v) {
          <button
            type="button"
            class="rounded-full py-2 font-medium cursor-pointer transition-colors"
            [class]="view() === v ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'"
            (click)="setView(v)"
          >
            {{ (v === 'upcoming' ? 'booking.upcoming' : 'booking.history') | t }}
            @if (v === 'upcoming' && api.pendingCount()) {
              <span class="ml-1 rounded-full bg-red-500 text-white text-[10px] font-semibold px-1.5 py-0.5">
                {{ api.pendingCount() }}
              </span>
            }
          </button>
        }
      </div>

      @if (error()) {
        <p class="text-sm text-red-600 mb-3">{{ error() }}</p>
      }

      <div class="flex flex-col gap-2.5">
        @for (row of rows(); track row.key) {
          @if (row.day) {
            <h3 class="text-sm font-semibold text-gray-600 mt-2 first:mt-0">{{ row.day }}</h3>
          } @else if (row.booking; as b) {
            <article class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex flex-col gap-1.5">
              <div class="flex items-center gap-2">
                <span class="flex-1 font-semibold text-sm text-gray-900 truncate">
                  {{ b.clientName || b.clientPhone || '—' }}
                </span>
                <span class="rounded-full px-2 py-0.5 text-xs font-medium" [class]="status(b).cls">
                  {{ status(b).label | t }}
                </span>
              </div>
              <div class="flex items-center gap-1.5 text-sm font-medium text-gray-900">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-blue-700" aria-hidden="true">
                  <rect width="18" height="18" x="3" y="4" rx="2"></rect>
                  <path d="M16 2v4"></path><path d="M8 2v4"></path><path d="M3 10h18"></path>
                </svg>
                {{ slot(b) }}
              </div>
              @if (b.listingTitle) {
                <div class="text-sm text-gray-600">{{ b.listingTitle }}</div>
              }
              @if (b.note) {
                <div class="text-xs text-gray-500 line-clamp-3">“{{ b.note }}”</div>
              }

              @if (view() === 'upcoming') {
                <div class="flex flex-wrap items-center gap-2 mt-1">
                  @if (b.clientPhone) {
                    <a
                      [href]="'tel:' + b.clientPhone"
                      class="inline-flex items-center gap-1.5 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4" aria-hidden="true">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                      </svg>
                      {{ b.clientPhone }}
                    </a>
                  }
                  <span class="flex-1"></span>
                  @if (b.status === 'PENDING') {
                    <button
                      type="button"
                      [disabled]="!!busy()[b.id]"
                      class="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-60"
                      (click)="act(b, 'reject')"
                    >
                      {{ (busy()[b.id] === 'reject' ? 'common.loading' : 'booking.reject') | t }}
                    </button>
                    <button
                      type="button"
                      [disabled]="!!busy()[b.id] || !isFuture(b)"
                      class="rounded-md bg-green-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-700 cursor-pointer disabled:opacity-60"
                      (click)="act(b, 'accept')"
                    >
                      {{ (busy()[b.id] === 'accept' ? 'common.loading' : 'booking.acceptBtn') | t }}
                    </button>
                  } @else if (b.status === 'ACCEPTED' && isFuture(b)) {
                    <button
                      type="button"
                      [disabled]="!!busy()[b.id]"
                      class="px-2 py-1.5 text-sm text-red-600 hover:underline cursor-pointer disabled:opacity-60"
                      (click)="act(b, 'reject')"
                    >
                      {{ 'booking.cancelBooking' | t }}
                    </button>
                  }
                </div>
              }
            </article>
          }
        }
      </div>

      @if (loading()) {
        <div class="text-center text-gray-500 py-8">{{ 'common.loading' | t }}</div>
      } @else if (loadError() && !items().length) {
        <div class="text-center py-10">
          <p class="text-gray-600 mb-3">{{ 'booking.loadError' | t }}</p>
          <button
            type="button"
            class="px-4 py-2 rounded-md border border-gray-300 text-sm hover:bg-gray-100 cursor-pointer"
            (click)="reload()"
          >
            {{ 'common.retry' | t }}
          </button>
        </div>
      } @else if (!items().length) {
        <div class="text-center py-14 px-4">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="h-12 w-12 text-gray-300 mx-auto mb-3" aria-hidden="true">
            <rect width="18" height="18" x="3" y="4" rx="2"></rect>
            <path d="M16 2v4"></path><path d="M8 2v4"></path><path d="M3 10h18"></path>
          </svg>
          <div class="font-semibold text-gray-900">{{ 'booking.empty' | t }}</div>
          <p class="text-sm text-gray-500 mt-1 max-w-sm mx-auto">{{ 'booking.emptyBody' | t }}</p>
        </div>
      } @else if (!end()) {
        <div class="text-center mt-4">
          <button
            type="button"
            class="px-4 py-2 rounded-md border border-gray-300 bg-white text-sm hover:bg-gray-100 cursor-pointer"
            (click)="more()"
          >
            {{ 'booking.loadMore' | t }}
          </button>
        </div>
      }
    </div>
  `,
})
export class Bookings implements OnInit {
  readonly api = inject(BookingService);
  private i18n = inject(I18nService);
  private sse = inject(SseService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly views: View[] = ['upcoming', 'history'];
  readonly view = signal<View>('upcoming');
  readonly items = signal<Booking[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly end = signal(true);
  readonly error = signal<string | null>(null);
  readonly busy = signal<Record<number, 'accept' | 'reject'>>({});
  private page = 0;

  /** Upcoming requests are grouped under a day heading, as in the app. */
  readonly rows = computed(() => {
    const rows: { key: string; day?: string; booking?: Booking }[] = [];
    let lastDay = '';
    for (const b of this.items()) {
      const day = b.startAt.slice(0, 10);
      if (this.view() === 'upcoming' && day !== lastDay) {
        lastDay = day;
        rows.push({ key: 'd' + day, day: this.formatDay(day) });
      }
      rows.push({ key: 'b' + b.id, booking: b });
    }
    return rows;
  });

  ngOnInit() {
    this.reload();
    // A new request or a client's cancellation shows up at once.
    this.sse.booking$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload());
  }

  setView(v: View) {
    if (this.view() === v) return;
    this.view.set(v);
    this.reload();
  }

  reload() {
    this.page = 0;
    this.error.set(null);
    this.fetch(true);
    this.api.refreshPendingCount();
  }

  more() {
    this.page++;
    this.fetch(false);
  }

  private fetch(replace: boolean) {
    const view = this.view();
    this.loading.set(true);
    this.loadError.set(false);
    this.api.agentBookings(view, this.page, PAGE_SIZE).subscribe({
      next: (page) => {
        if (view !== this.view()) return;
        this.items.set(replace ? page.content : [...this.items(), ...page.content]);
        this.end.set(page.last ?? this.page + 1 >= page.totalPages);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }

  act(b: Booking, action: 'accept' | 'reject') {
    this.busy.update((m) => ({ ...m, [b.id]: action }));
    this.error.set(null);
    const call = action === 'accept' ? this.api.accept(b.id) : this.api.reject(b.id);
    const done = () =>
      this.busy.update((m) => {
        const { [b.id]: _, ...rest } = m;
        return rest;
      });
    call.subscribe({
      next: (updated) => {
        done();
        this.items.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        // Accepting rejects overlapping requests server-side; reload to show that.
        if (action === 'accept') this.reload();
        else this.api.refreshPendingCount();
      },
      error: () => {
        done();
        this.error.set(this.i18n.t('booking.actionError'));
        this.reload();
      },
    });
  }

  openServices() {
    this.router.navigate(['/services']);
  }

  status(b: Booking) {
    return STATUS_STYLE[b.status] ?? STATUS_STYLE.CANCELLED;
  }

  isFuture(b: Booking): boolean {
    return new Date(b.startAt).getTime() > Date.now();
  }

  private get locale(): string {
    return LOCALES[this.i18n.lang()] ?? 'en-GB';
  }

  /** "Tue, 1 December · 10:30 – 11:00". */
  slot(b: Booking): string {
    const start = new Date(b.startAt);
    const date = start.toLocaleDateString(this.locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
    });
    return `${date} · ${b.startAt.slice(11, 16)} – ${b.endAt.slice(11, 16)}`;
  }

  private formatDay(isoDay: string): string {
    const today = new Date();
    const key = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const tomorrow = new Date(today.getTime() + 86_400_000);
    if (isoDay === key(today)) return this.i18n.t('booking.today');
    if (isoDay === key(tomorrow)) return this.i18n.t('booking.tomorrow');
    return new Date(isoDay + 'T00:00:00').toLocaleDateString(this.locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }
}
