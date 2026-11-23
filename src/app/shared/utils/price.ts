import { Component, inject, Injectable, Pipe, PipeTransform, signal } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';

/** Anything that carries the two listing prices: USD in `price`, so'm in `priceUzs`. */
export interface Priced {
  price?: number | string | null;
  priceUzs?: number | string | null;
}

/**
 * "$1,300 · 15 600 000 so'm", or just the one that is set; '' when neither is. Listings carry both
 * currencies side by side, entered by the agent, so nothing here converts one into the other.
 */
export function formatPrices(
  item: Priced | null | undefined,
  i18n: I18nService,
  only?: PriceCurrency,
): string {
  if (!item) return '';
  const lang = i18n.lang();
  const usd = toAmount(item.price);
  const uzs = toAmount(item.priceUzs);
  const usdText = usd != null ? `$${usd.toLocaleString(lang)}` : null;
  const uzsText = uzs != null ? `${uzs.toLocaleString(lang)} ${i18n.t('price.som')}` : null;
  // One currency (tables): the chosen one, else the other, so a listing priced only in so'm
  // doesn't look unpriced.
  if (only === 'USD') return usdText ?? uzsText ?? '';
  if (only === 'UZS') return uzsText ?? usdText ?? '';
  return [usdText, uzsText].filter(Boolean).join(' · ');
}

export type PriceCurrency = 'USD' | 'UZS';

const CURRENCY_KEY = 'tablePriceCurrency';

/** Which of the two prices the listing tables show: USD unless the admin switched. Remembered. */
@Injectable({ providedIn: 'root' })
export class PriceCurrencyService {
  readonly currency = signal<PriceCurrency>(
    localStorage.getItem(CURRENCY_KEY) === 'UZS' ? 'UZS' : 'USD',
  );

  set(currency: PriceCurrency) {
    this.currency.set(currency);
    localStorage.setItem(CURRENCY_KEY, currency);
  }
}

/** Whether at least one of the two prices is filled in. */
export function hasPrice(item: Priced | null | undefined): boolean {
  return toAmount(item?.price) != null || toAmount(item?.priceUzs) != null;
}

function toAmount(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** `{{ listing | prices }}` — impure so it re-renders when the language changes. */
@Pipe({ name: 'prices', pure: false })
export class PricesPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(item: Priced | null | undefined): string {
    return formatPrices(item, this.i18n);
  }
}

/** `{{ listing | price }}`: only the currency picked with the table switch. */
@Pipe({ name: 'price', pure: false })
export class PricePipe implements PipeTransform {
  private i18n = inject(I18nService);
  private currency = inject(PriceCurrencyService);

  transform(item: Priced | null | undefined): string {
    return formatPrices(item, this.i18n, this.currency.currency());
  }
}

/** "USD $ | so'm" switch above the listing tables. */
@Component({
  selector: 'app-price-currency-toggle',
  template: `
    <div
      class="inline-flex rounded-md border border-gray-300 overflow-hidden text-xs font-semibold normal-case bg-white"
      role="group"
    >
      @for (c of options; track c) {
        <button
          type="button"
          class="px-3 py-1.5 cursor-pointer border-r border-gray-300 last:border-r-0"
          [class.bg-blue-700]="service.currency() === c"
          [class.text-white]="service.currency() === c"
          [class.text-gray-700]="service.currency() !== c"
          [attr.aria-pressed]="service.currency() === c"
          (click)="service.set(c)"
        >
          {{ c === 'USD' ? 'USD $' : i18n.t('price.som') }}
        </button>
      }
    </div>
  `,
})
export class PriceCurrencyToggle {
  readonly service = inject(PriceCurrencyService);
  readonly i18n = inject(I18nService);
  readonly options: PriceCurrency[] = ['USD', 'UZS'];
}
