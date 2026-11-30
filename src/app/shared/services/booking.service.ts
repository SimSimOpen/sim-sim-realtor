import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { PRODUCT_URL } from '../constants/urls';
import { Page } from '../models/commont-models';

const BOOKING_URL = `${PRODUCT_URL}/v1/booking`;

export const WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** Times are wall-clock "HH:mm" or "HH:mm:ss" in Asia/Tashkent, as the backend sends them. */
export interface WorkingHours {
  dayOfWeek: Weekday;
  openTime: string;
  closeTime: string;
}

export interface Schedule {
  listingId?: number | null;
  enabled: boolean;
  slotMinutes: number;
  hours: WorkingHours[];
}

export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';

export interface Booking {
  id: number;
  listingId: number;
  listingTitle?: string | null;
  agentId?: number | null;
  clientId?: number | null;
  clientName?: string | null;
  clientPhone?: string | null;
  /** ISO local date-time, e.g. 2026-12-01T10:30:00. */
  startAt: string;
  endAt: string;
  status: BookingStatus;
  note?: string | null;
  createdAt?: string | null;
}

/** Working hours and appointment requests of service listings (same API as the mobile app). */
@Injectable({ providedIn: 'root' })
export class BookingService {
  private http = inject(HttpClient);

  /** Requests waiting for the agent's answer, for the sidebar badge. */
  readonly pendingCount = signal(0);

  getSchedule(listingId: number): Observable<Schedule> {
    return this.http.get<Schedule>(`${BOOKING_URL}/schedule/${listingId}`);
  }

  saveSchedule(listingId: number, schedule: Schedule): Observable<Schedule> {
    return this.http.put<Schedule>(`${BOOKING_URL}/schedule/${listingId}`, schedule);
  }

  agentBookings(view: 'upcoming' | 'history', page: number, size: number): Observable<Page<Booking>> {
    const params = new HttpParams().append('view', view).append('page', page).append('size', size);
    return this.http.get<Page<Booking>>(`${BOOKING_URL}/agent`, { params });
  }

  accept(id: number): Observable<Booking> {
    return this.http.post<Booking>(`${BOOKING_URL}/${id}/accept`, {});
  }

  /** Also cancels an accepted booking. */
  reject(id: number): Observable<Booking> {
    return this.http.post<Booking>(`${BOOKING_URL}/${id}/reject`, {});
  }

  refreshPendingCount() {
    this.http
      .get<{ count: number }>(`${BOOKING_URL}/agent/pending-count`)
      .pipe(tap((r) => this.pendingCount.set(r?.count ?? 0)))
      .subscribe({ error: () => {} });
  }
}

/** True when clients can book this listing: switched on and open at least one day. */
export function bookingOn(schedule: Schedule | null | undefined): boolean {
  return !!schedule?.enabled && !!schedule.hours?.length;
}

/** "09:00:00" -> "09:00". */
export function hhmm(time: string): string {
  return time.slice(0, 5);
}
