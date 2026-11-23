import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { PRODUCT_URL } from '../constants/urls';
import { ListingKind } from './statistics.service';

const REPORTS_URL = `${PRODUCT_URL}/v1/reports`;

export type ReportReason = 'FAKE' | 'SCAM' | 'WRONG_INFO' | 'UNAVAILABLE' | 'INAPPROPRIATE' | 'OTHER';
export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';

/** A user's complaint about a listing; listing fields are null once the listing is gone. */
export interface ListingReport {
  id: number;
  kind: ListingKind;
  listingId: number;
  listingTitle: string | null;
  listingStatus: string | null;
  listingDeleted: boolean;
  agent: string | null;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reporterId: number;
  reporter: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface ReportPage {
  content: ListingReport[];
  totalElements: number;
  last: boolean;
}

/** Complaints users file about listings on the public site and in the app. Admins only. */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private http = inject(HttpClient);

  /** Open complaints, for the menu badge. */
  readonly openCount = signal(0);

  list(status: ReportStatus | null, page: number, size = 20): Observable<ReportPage> {
    const params: Record<string, string | number> = { page, size };
    if (status) params['status'] = status;
    return this.http.get<ReportPage>(REPORTS_URL, { params });
  }

  setStatus(id: number, status: ReportStatus): Observable<ListingReport> {
    return this.http
      .post<ListingReport>(`${REPORTS_URL}/${id}/status`, { status })
      .pipe(tap(() => this.refreshOpenCount()));
  }

  refreshOpenCount() {
    this.http.get<{ count: number }>(`${REPORTS_URL}/open-count`).subscribe({
      next: (r) => this.openCount.set(r.count),
      error: () => {},
    });
  }
}
