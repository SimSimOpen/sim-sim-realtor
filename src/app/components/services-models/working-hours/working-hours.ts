import { Component, EventEmitter, inject, Input, OnInit, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { TranslatePipe } from '../../../shared/i18n/translate.pipe';
import { I18nService } from '../../../shared/i18n/i18n.service';
import { TranslationKey } from '../../../shared/i18n/translations';
import {
  BookingService,
  hhmm,
  Schedule,
  WEEKDAYS,
  Weekday,
} from '../../../shared/services/booking.service';

/** Same choices as the mobile app's hours editor. */
const SLOT_LENGTHS = [15, 20, 30, 45, 60, 90, 120];

/** One weekday in the editor; like the app, it offers one open interval per day. */
interface DayRow {
  day: Weekday;
  open: boolean;
  from: string;
  to: string;
}

@Component({
  selector: 'app-working-hours',
  imports: [FormsModule, TranslatePipe],
  template: `
    <div class="flex flex-col max-h-[90dvh] w-full sm:w-[560px]">
      <header class="border-b border-gray-300 p-4 sm:p-6 pr-14">
        <h1 class="text-lg sm:text-xl font-bold">{{ 'booking.workingHours' | t }}</h1>
        @if (title) {
          <span class="text-sm text-gray-500 line-clamp-1">{{ title }}</span>
        }
      </header>

      <main class="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-5">
        @if (loadError()) {
          <div class="text-center py-8">
            <p class="text-gray-600 mb-3">{{ 'booking.loadError' | t }}</p>
            <button
              type="button"
              class="px-4 py-2 rounded-md border border-gray-300 text-sm hover:bg-gray-100 cursor-pointer"
              (click)="load()"
            >
              {{ 'common.retry' | t }}
            </button>
          </div>
        } @else if (!loaded()) {
          <div class="text-center text-gray-500 py-10">{{ 'common.loading' | t }}</div>
        } @else {
          <section
            class="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <div class="flex-1">
              <div class="font-semibold text-sm text-gray-900">{{ 'booking.accept' | t }}</div>
              <div class="text-xs text-gray-500 mt-0.5">{{ 'booking.acceptBody' | t }}</div>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="enabled"
              class="switch"
              [class.on]="enabled"
              (click)="enabled = !enabled; dirty()"
            >
              <span></span>
            </button>
          </section>

          <section>
            <h6 class="font-semibold text-sm mb-2">{{ 'booking.slotLength' | t }}</h6>
            <div class="flex flex-wrap gap-2">
              @for (m of slotLengths; track m) {
                <button
                  type="button"
                  class="rounded-full border px-3.5 py-1.5 text-sm font-medium cursor-pointer transition-colors"
                  [class]="
                    m === slotMinutes
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-white border-gray-300 text-gray-700 hover:border-blue-400'
                  "
                  (click)="slotMinutes = m; dirty()"
                >
                  {{ 'booking.minutes' | t: { count: m } }}
                </button>
              }
            </div>
          </section>

          <section>
            <h6 class="font-semibold text-sm mb-2">{{ 'booking.week' | t }}</h6>
            <div class="rounded-xl border border-gray-200 bg-white shadow-sm divide-y divide-gray-100">
              @for (d of days; track d.day) {
                <div class="flex items-center gap-2 px-3 sm:px-4 py-2.5 min-h-14">
                  <span class="w-24 sm:w-28 shrink-0 font-medium text-sm text-gray-900">
                    {{ dayLabel(d.day) | t }}
                  </span>
                  @if (d.open) {
                    <div class="flex items-center gap-1 min-w-0">
                      <input
                        type="time"
                        class="time-box"
                        [(ngModel)]="d.from"
                        (ngModelChange)="dirty()"
                        [attr.aria-label]="('booking.opens' | t) + ' ' + (dayLabel(d.day) | t)"
                      />
                      <span class="text-gray-400">–</span>
                      <input
                        type="time"
                        class="time-box"
                        [(ngModel)]="d.to"
                        (ngModelChange)="dirty()"
                        [attr.aria-label]="('booking.closes' | t) + ' ' + (dayLabel(d.day) | t)"
                      />
                    </div>
                  } @else {
                    <span class="text-sm text-gray-400">{{ 'booking.closed' | t }}</span>
                  }
                  <span class="flex-1"></span>
                  <button
                    type="button"
                    role="switch"
                    [attr.aria-checked]="d.open"
                    [attr.aria-label]="dayLabel(d.day) | t"
                    class="switch shrink-0"
                    [class.on]="d.open"
                    (click)="d.open = !d.open; dirty()"
                  >
                    <span></span>
                  </button>
                </div>
              }
            </div>
          </section>
        }
      </main>

      <footer class="border-t border-gray-300 p-4 sm:px-6 bg-white">
        @if (error()) {
          <p class="text-sm text-red-600 mb-2">{{ error() }}</p>
        }
        <div class="flex gap-2 justify-end">
          <button
            type="button"
            class="px-4 py-2 border rounded-md border-gray-300 text-sm cursor-pointer hover:bg-gray-100"
            (click)="closeModal.emit()"
          >
            {{ 'common.close' | t }}
          </button>
          <button
            type="button"
            [disabled]="saving() || !loaded()"
            class="px-5 py-2 rounded-md text-white text-sm font-semibold shadow-sm cursor-pointer disabled:opacity-60 flex-1 sm:flex-none"
            [class]="saved() ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-700 hover:bg-blue-800'"
            (click)="save()"
          >
            {{ (saving() ? 'common.loading' : saved() ? 'booking.saved' : 'booking.save') | t }}
          </button>
        </div>
      </footer>
    </div>
  `,
  styles: `
    .switch {
      position: relative;
      width: 2.75rem;
      height: 1.5rem;
      border-radius: 9999px;
      background: #e5e7eb;
      border: 1px solid #d1d5db;
      cursor: pointer;
      transition: background 0.15s;
      span {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 1.125rem;
        height: 1.125rem;
        border-radius: 9999px;
        background: #fff;
        box-shadow: 0 1px 2px rgb(0 0 0 / 0.25);
        transition: transform 0.15s;
      }
      &.on {
        background: #1d4ed8;
        border-color: #1d4ed8;
        span {
          transform: translateX(1.25rem);
        }
      }
    }
    .time-box {
      background: #f3f4f6;
      border-radius: 6px;
      padding: 4px 6px;
      font-weight: 500;
      font-size: 0.875rem;
      color: #111827;
      outline: none;
      min-width: 0;
      &:focus {
        box-shadow: 0 0 0 2px #93c5fd;
      }
    }
  `,
})
export class WorkingHoursEditor implements OnInit {
  @Input({ required: true }) listingId!: number;
  @Input() title = '';
  @Output() closeModal = new EventEmitter<void>();
  @Output() changed = new EventEmitter<Schedule>();

  private api = inject(BookingService);
  private i18n = inject(I18nService);
  private toastr = inject(ToastrService);

  readonly slotLengths = SLOT_LENGTHS;
  readonly loaded = signal(false);
  readonly loadError = signal(false);
  readonly saving = signal(false);
  readonly saved = signal(false);
  readonly error = signal<string | null>(null);

  enabled = true;
  slotMinutes = 30;
  days: DayRow[] = [];

  ngOnInit() {
    this.load();
  }

  load() {
    this.loadError.set(false);
    this.api.getSchedule(this.listingId).subscribe({
      next: (s) => {
        this.apply(s);
        this.loaded.set(true);
      },
      error: () => this.loadError.set(true),
    });
  }

  private apply(s: Schedule) {
    // A first schedule starts as a typical shop week: Mon-Sat 09:00-19:00 (as in the app).
    const fresh = !s.hours?.length;
    this.enabled = fresh ? true : s.enabled;
    this.slotMinutes = s.slotMinutes || 30;
    this.days = WEEKDAYS.map((day) => {
      const h = s.hours?.find((x) => x.dayOfWeek === day);
      return h
        ? { day, open: true, from: hhmm(h.openTime), to: hhmm(h.closeTime) }
        : { day, open: fresh && day !== 'SUNDAY', from: '09:00', to: '19:00' };
    });
  }

  dayLabel(day: Weekday): TranslationKey {
    return `booking.day.${day}` as TranslationKey;
  }

  dirty() {
    this.saved.set(false);
    this.error.set(null);
  }

  save() {
    const bad = this.days.find((d) => d.open && !(d.from && d.to && d.to > d.from));
    if (bad) {
      this.error.set(this.i18n.t('booking.badHours', { day: this.i18n.t(this.dayLabel(bad.day)) }));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const body: Schedule = {
      listingId: this.listingId,
      enabled: this.enabled,
      slotMinutes: this.slotMinutes,
      hours: this.days
        .filter((d) => d.open)
        .map((d) => ({ dayOfWeek: d.day, openTime: d.from, closeTime: d.to })),
    };
    this.api.saveSchedule(this.listingId, body).subscribe({
      next: (s) => {
        this.apply(s);
        this.saving.set(false);
        this.saved.set(true);
        this.toastr.success(this.i18n.t('booking.saved'));
        this.changed.emit(s);
      },
      error: () => {
        this.saving.set(false);
        this.error.set(this.i18n.t('booking.saveError'));
      },
    });
  }
}
