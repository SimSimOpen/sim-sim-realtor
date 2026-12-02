import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { EnvironmentTs } from '../../environments/environment';
import { Common } from '../../shared/common';
import { I18nService } from '../../shared/i18n/i18n.service';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { TranslationKey } from '../../shared/i18n/translations';
import {
  ListingReport,
  ReportReason,
  ReportService,
  ReportStatus,
} from '../../shared/services/report.service';
import { ListingKind } from '../../shared/services/statistics.service';

const PAGE_SLUG: Record<ListingKind, string> = {
  PROPERTY: 'real-estate',
  CAR: 'cars',
  SECOND_HAND: 'second-hand',
  SERVICE: 'services',
};

const PAGE_SIZE = 20;

/** Complaints users filed about listings ("fake", "scam", ...). Admins resolve or dismiss them. */
@Component({
  selector: 'app-complaints',
  imports: [DatePipe, TranslatePipe],
  template: `
    <div class="px-3 py-4 md:p-6 space-y-4 md:space-y-6">
      <section class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-xl md:text-2xl text-black font-bold">{{ 'menu.complaints' | t }}</h1>
          <span class="text-gray-500">{{ 'complaints.subtitle' | t }}</span>
        </div>
        <div class="flex rounded-md border border-gray-300 overflow-hidden text-sm">
          @for (tab of tabs; track tab.key) {
            <button
              type="button"
              class="px-4 py-2 border-r border-gray-300 last:border-r-0 hover:opacity-90"
              [class.bg-blue-700]="filter() === tab.status"
              [class.text-white]="filter() === tab.status"
              (click)="setFilter(tab.status)"
            >
              {{ tab.key | t }}
            </button>
          }
        </div>
      </section>

      <section class="min-[1500px]:hidden grid md:grid-cols-2 gap-2.5">
        @for (r of reports(); track r.id) {
          <article class="rounded-xl border border-gray-200 bg-white p-3 shadow-sm flex flex-col gap-2 text-sm">
            <div class="flex items-start gap-2">
              <div class="min-w-0 flex-1">
                @if (r.listingDeleted) {
                  <div class="font-semibold text-gray-500">
                    {{ r.listingTitle ?? ('complaints.listingGone' | t) }}
                  </div>
                } @else {
                  <a
                    class="font-semibold text-blue-700 hover:underline"
                    [href]="listingUrl(r)"
                    target="_blank"
                    rel="noopener"
                    >{{ r.listingTitle }}</a
                  >
                }
                <div class="text-xs text-gray-500">
                  {{ kindLabel(r.kind) }} #{{ r.listingId }}
                  @if (r.listingDeleted) {
                    · {{ 'complaints.deleted' | t }}
                  } @else if (r.listingStatus) {
                    · {{ common.formatEnum(r.listingStatus) }}
                  }
                  @if (r.agent) {
                    · {{ 'complaints.agent' | t }}: {{ r.agent }}
                  }
                </div>
              </div>
              <span
                class="shrink-0 inline-block rounded-full px-2 py-0.5 text-xs font-semibold"
                [class.bg-amber-100]="r.status === 'OPEN'"
                [class.text-amber-800]="r.status === 'OPEN'"
                [class.bg-green-100]="r.status === 'RESOLVED'"
                [class.text-green-800]="r.status === 'RESOLVED'"
                [class.bg-gray-100]="r.status === 'DISMISSED'"
                [class.text-gray-600]="r.status === 'DISMISSED'"
                >{{ statusLabel(r.status) }}</span
              >
            </div>
            <div>
              <span
                class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold"
                [class]="reasonClass(r.reason)"
                >{{ reasonLabel(r.reason) }}</span
              >
              @if (r.details) {
                <p class="mt-1 whitespace-pre-line break-words text-gray-700">{{ r.details }}</p>
              }
            </div>
            <div class="text-xs text-gray-500">
              {{ 'complaints.reporter' | t }}: {{ r.reporter ?? '—' }} ·
              {{ r.createdAt | date: 'dd.MM.yyyy HH:mm' }}
            </div>
            <div class="flex justify-end gap-2">
              @if (r.status === 'OPEN') {
                <button
                  type="button"
                  class="rounded border border-gray-300 px-3 py-1.5 text-xs font-semibold hover:bg-gray-100 disabled:opacity-50"
                  [disabled]="busyId() === r.id"
                  (click)="setStatus(r, 'DISMISSED')"
                >
                  {{ 'complaints.dismiss' | t }}
                </button>
                <button
                  type="button"
                  class="rounded bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  [disabled]="busyId() === r.id"
                  (click)="setStatus(r, 'RESOLVED')"
                >
                  {{ 'complaints.resolve' | t }}
                </button>
              } @else {
                <button
                  type="button"
                  class="rounded border border-gray-300 px-3 py-1.5 text-xs font-semibold hover:bg-gray-100 disabled:opacity-50"
                  [disabled]="busyId() === r.id"
                  (click)="setStatus(r, 'OPEN')"
                >
                  {{ 'complaints.reopen' | t }}
                </button>
              }
            </div>
          </article>
        } @empty {
          <div class="col-span-full p-8 text-center text-gray-500">
            {{ (loading() ? 'common.loading' : 'complaints.empty') | t }}
          </div>
        }
      </section>

      <section class="bg-white shadow-sm rounded-md overflow-x-auto hidden min-[1500px]:block">
        <table class="w-full text-sm">
          <thead class="text-gray-500 text-xs uppercase border-b border-gray-300">
            <tr class="text-left">
              <th class="p-3">{{ 'complaints.listing' | t }}</th>
              <th class="p-3">{{ 'complaints.reason' | t }}</th>
              <th class="p-3">{{ 'complaints.reporter' | t }}</th>
              <th class="p-3">{{ 'table.date' | t }}</th>
              <th class="p-3">{{ 'table.status' | t }}</th>
              <th class="p-3">{{ 'table.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (r of reports(); track r.id) {
              <tr class="border-b border-gray-200 last:border-b-0 align-top hover:bg-gray-50">
                <td class="p-3 max-w-xs">
                  @if (r.listingDeleted) {
                    <div class="font-semibold text-gray-500">
                      {{ r.listingTitle ?? ('complaints.listingGone' | t) }}
                    </div>
                  } @else {
                    <a
                      class="font-semibold text-blue-700 hover:underline"
                      [href]="listingUrl(r)"
                      target="_blank"
                      rel="noopener"
                      >{{ r.listingTitle }}</a
                    >
                  }
                  <div class="text-xs text-gray-500">
                    {{ kindLabel(r.kind) }} #{{ r.listingId }}
                    @if (r.listingDeleted) {
                      · {{ 'complaints.deleted' | t }}
                    } @else if (r.listingStatus) {
                      · {{ common.formatEnum(r.listingStatus) }}
                    }
                  </div>
                  @if (r.agent) {
                    <div class="text-xs text-gray-500">{{ 'complaints.agent' | t }}: {{ r.agent }}</div>
                  }
                </td>
                <td class="p-3 max-w-md">
                  <span
                    class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold"
                    [class]="reasonClass(r.reason)"
                    >{{ reasonLabel(r.reason) }}</span
                  >
                  @if (r.details) {
                    <p class="mt-1 whitespace-pre-line break-words text-gray-700">{{ r.details }}</p>
                  }
                </td>
                <td class="p-3">{{ r.reporter ?? '—' }}</td>
                <td class="p-3 whitespace-nowrap">{{ r.createdAt | date: 'dd.MM.yyyy HH:mm' }}</td>
                <td class="p-3 whitespace-nowrap">
                  <span
                    class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold"
                    [class.bg-amber-100]="r.status === 'OPEN'"
                    [class.text-amber-800]="r.status === 'OPEN'"
                    [class.bg-green-100]="r.status === 'RESOLVED'"
                    [class.text-green-800]="r.status === 'RESOLVED'"
                    [class.bg-gray-100]="r.status === 'DISMISSED'"
                    [class.text-gray-600]="r.status === 'DISMISSED'"
                    >{{ statusLabel(r.status) }}</span
                  >
                  @if (r.resolvedAt) {
                    <div class="text-xs text-gray-400 mt-1">{{ r.resolvedAt | date: 'dd.MM HH:mm' }}</div>
                  }
                </td>
                <td class="p-3 whitespace-nowrap">
                  @if (r.status === 'OPEN') {
                    <button
                      type="button"
                      class="mr-2 rounded bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                      [disabled]="busyId() === r.id"
                      [title]="'complaints.resolveHint' | t"
                      (click)="setStatus(r, 'RESOLVED')"
                    >
                      {{ 'complaints.resolve' | t }}
                    </button>
                    <button
                      type="button"
                      class="rounded border border-gray-300 px-3 py-1 text-xs font-semibold hover:bg-gray-100 disabled:opacity-50"
                      [disabled]="busyId() === r.id"
                      [title]="'complaints.dismissHint' | t"
                      (click)="setStatus(r, 'DISMISSED')"
                    >
                      {{ 'complaints.dismiss' | t }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="rounded border border-gray-300 px-3 py-1 text-xs font-semibold hover:bg-gray-100 disabled:opacity-50"
                      [disabled]="busyId() === r.id"
                      (click)="setStatus(r, 'OPEN')"
                    >
                      {{ 'complaints.reopen' | t }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="p-8 text-center text-gray-500">
                  {{ (loading() ? 'common.loading' : 'complaints.empty') | t }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      @if (hasMore()) {
        <div class="text-center">
          <button
            type="button"
            class="rounded border border-gray-300 bg-white px-5 py-2 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
            [disabled]="loading()"
            (click)="loadMore()"
          >
            {{ 'complaints.loadMore' | t }}
          </button>
        </div>
      }
    </div>
  `,
})
export class Complaints implements OnInit {
  readonly common = inject(Common);
  private reportService = inject(ReportService);
  private i18n = inject(I18nService);
  private toast = inject(ToastrService);

  readonly tabs: { key: TranslationKey; status: ReportStatus | null }[] = [
    { key: 'complaints.status.OPEN', status: 'OPEN' },
    { key: 'complaints.status.RESOLVED', status: 'RESOLVED' },
    { key: 'complaints.status.DISMISSED', status: 'DISMISSED' },
    { key: 'complaints.all', status: null },
  ];

  readonly filter = signal<ReportStatus | null>('OPEN');
  readonly reports = signal<ListingReport[]>([]);
  readonly loading = signal(false);
  readonly hasMore = signal(false);
  readonly busyId = signal<number | null>(null);
  private page = 0;

  ngOnInit() {
    this.load(true);
    this.reportService.refreshOpenCount();
  }

  setFilter(status: ReportStatus | null) {
    if (this.filter() === status) return;
    this.filter.set(status);
    this.load(true);
  }

  loadMore() {
    this.load(false);
  }

  setStatus(report: ListingReport, status: ReportStatus) {
    this.busyId.set(report.id);
    this.reportService.setStatus(report.id, status).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        // A filtered tab drops the row once it no longer matches; "All" keeps it, updated.
        const filter = this.filter();
        this.reports.update((list) =>
          filter && updated.status !== filter
            ? list.filter((r) => r.id !== updated.id)
            : list.map((r) => (r.id === updated.id ? updated : r)),
        );
        this.toast.success(this.i18n.t('complaints.updated'));
      },
      error: () => {
        this.busyId.set(null);
        this.toast.error(this.i18n.t('complaints.updateFailed'));
      },
    });
  }

  listingUrl(r: ListingReport): string {
    return `${EnvironmentTs.CLIENT_URL}/${PAGE_SLUG[r.kind]}?listing=${r.listingId}`;
  }

  kindLabel(kind: ListingKind): string {
    return this.i18n.t(`complaints.kind.${kind}` as TranslationKey);
  }

  reasonLabel(reason: ReportReason): string {
    return this.i18n.t(`complaints.reason.${reason}` as TranslationKey);
  }

  statusLabel(status: ReportStatus): string {
    return this.i18n.t(`complaints.status.${status}` as TranslationKey);
  }

  reasonClass(reason: ReportReason): string {
    switch (reason) {
      case 'FAKE':
      case 'SCAM':
        return 'bg-red-100 text-red-800';
      case 'INAPPROPRIATE':
        return 'bg-purple-100 text-purple-800';
      case 'WRONG_INFO':
      case 'UNAVAILABLE':
        return 'bg-amber-100 text-amber-800';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  }

  private load(reset: boolean) {
    if (reset) {
      this.page = 0;
      this.reports.set([]);
    }
    this.loading.set(true);
    const status = this.filter();
    this.reportService.list(status, this.page, PAGE_SIZE).subscribe({
      next: (res) => {
        // Ignore an answer for a tab the admin has already left.
        if (status !== this.filter()) return;
        this.loading.set(false);
        this.reports.update((list) => (reset ? res.content : [...list, ...res.content]));
        this.hasMore.set(!res.last);
        this.page++;
      },
      error: () => {
        this.loading.set(false);
        this.toast.error(this.i18n.t('complaints.loadFailed'));
      },
    });
  }
}
