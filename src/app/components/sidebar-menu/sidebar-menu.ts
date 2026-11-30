import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, inject } from '@angular/core';
import { ChatService } from '../../shared/services/chat.service';
import { ReportService } from '../../shared/services/report.service';
import { Common } from '../../shared/common';
import { Router } from '@angular/router';
import { AuthService } from '../../account/auth.service';
import { TranslatePipe } from '../../shared/i18n/translate.pipe';
import { BrandMark } from '../brand-mark';
import { EnvironmentTs } from '../../environments/environment';
import { LayoutService } from '../../shared/services/layout.service';
import { BookingService } from '../../shared/services/booking.service';
import { SseService } from '../../shared/services/sse.service';
import { BookingAlertsService } from '../../shared/services/booking-alerts.service';

@Component({
  selector: 'app-sidebar-menu',
  imports: [TranslatePipe, BrandMark],
  templateUrl: './sidebar-menu.html',
  styleUrl: './sidebar-menu.scss',
})
export class SidebarMenu {
  /** Agents manages other accounts, so only ADMIN and MANAGER see that entry. */
  readonly isAdmin: boolean;
  /** Unread chat messages, for the Messages badge. */
  readonly chat = inject(ChatService);
  /** Open complaints about listings, for the Complaints badge (admins only). */
  readonly reports = inject(ReportService);
  /** Closes the mobile drawer once an entry is picked. */
  readonly layout = inject(LayoutService);
  /** Appointment requests waiting for an answer, for the Requests badge. */
  readonly bookings = inject(BookingService);
  private sse = inject(SseService);

  constructor(
    public common: Common,
    private router: Router,
    private authService: AuthService,
  ) {
    this.common.activeMenuItem = this.router.url;
    this.isAdmin = this.authService.isAdminRole();
    this.chat.reload();
    if (this.isAdmin) this.reports.refreshOpenCount();
    this.bookings.refreshPendingCount();
    inject(BookingAlertsService).start();
    this.sse.booking$.pipe(takeUntilDestroyed()).subscribe(() => this.bookings.refreshPendingCount());
  }

  signOut() {
    this.common.navigateTo('/');
    this.authService.clearStorage();
  }
  redirectToClientPage() {
    window.open(EnvironmentTs.CLIENT_URL, '_self');
  }
}
