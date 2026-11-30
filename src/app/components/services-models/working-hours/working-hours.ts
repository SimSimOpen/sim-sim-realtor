import { Component, inject, Input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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

/**
 * Working hours as one section of the service form: the form saves them together with the
 * listing, so adding a bookable service is a single page.
 */
@Component({
  selector: 'app-working-hours',
  imports: [FormsModule, TranslatePipe],
  template: `
    <section class="flex flex-col gap-4">
      <div>
        <h6 class="text-lg font-semibold">{{ 'booking.workingHours' | t }}</h6>
      </div>

      @if (!loaded()) {
        <div class="text-sm text-gray-500 py-4">{{ 'common.loading' | t }}</div>
      } @else {
        <div class="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4">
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
            (click)="enabled = !enabled"
          >
            <span></span>
          </button>
        </div>

        @if (enabled) {
          <div>
            <div class="text-sm font-medium mb-2">{{ 'booking.slotLength' | t }}</div>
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
                  (click)="slotMinutes = m"
                >
                  {{ 'booking.minutes' | t: { count: m } }}
                </button>
              }
            </div>
          </div>

          <div>
            <div class="text-sm font-medium mb-2">{{ 'booking.week' | t }}</div>
            <div class="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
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
                        [attr.aria-label]="('booking.opens' | t) + ' ' + (dayLabel(d.day) | t)"
                      />
                      <span class="text-gray-400">–</span>
                      <input
                        type="time"
                        class="time-box"
                        [(ngModel)]="d.to"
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
                    (click)="d.open = !d.open"
                  >
                    <span></span>
                  </button>
                </div>
              }
            </div>
          </div>
        }
      }
    </section>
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
  /** The listing being edited; null for a new one, which starts from the default week. */
  @Input() listingId: number | null = null;

  private api = inject(BookingService);
  private i18n = inject(I18nService);

  readonly slotLengths = SLOT_LENGTHS;
  readonly loaded = signal(false);

  enabled = true;
  slotMinutes = 30;
  days: DayRow[] = [];

  ngOnInit() {
    const empty: Schedule = { enabled: false, slotMinutes: 30, hours: [] };
    if (this.listingId == null) {
      this.apply(empty);
      this.loaded.set(true);
      return;
    }
    this.api.getSchedule(this.listingId).subscribe({
      next: (s) => {
        this.apply(s);
        this.loaded.set(true);
      },
      // Unreadable: start from the default week rather than block the form.
      error: () => {
        this.apply(empty);
        this.loaded.set(true);
      },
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

  /** An error message for the form, or null when the hours can be saved. */
  validate(): string | null {
    if (!this.loaded() || !this.enabled) return null;
    const bad = this.days.find((d) => d.open && !(d.from && d.to && d.to > d.from));
    return bad
      ? this.i18n.t('booking.badHours', { day: this.i18n.t(this.dayLabel(bad.day)) })
      : null;
  }

  /** Null while still loading, so a slow read never overwrites saved hours with defaults. */
  value(listingId: number): Schedule | null {
    if (!this.loaded()) return null;
    return {
      listingId,
      enabled: this.enabled,
      slotMinutes: this.slotMinutes,
      hours: this.days
        .filter((d) => d.open)
        .map((d) => ({ dayOfWeek: d.day, openTime: d.from, closeTime: d.to })),
    };
  }
}
