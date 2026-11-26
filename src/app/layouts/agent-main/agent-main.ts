import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SidebarMenu } from '../../components/sidebar-menu/sidebar-menu';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Header } from '../../components/header/header';
import { SseService } from '../../shared/services/sse.service';
import { LayoutService } from '../../shared/services/layout.service';

@Component({
  selector: 'app-agent-main',
  imports: [SidebarMenu, RouterOutlet, Header],
  templateUrl: './agent-main.html',
  styleUrl: './agent-main.scss',
})
export class AgentMain {
  private sseService = inject(SseService);
  readonly layout = inject(LayoutService);

  constructor() {
    // Picking a menu entry on a phone should also close the drawer.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => this.layout.closeSidebar());
  }

  ngOnInit() {
    this.sseService.connect(); // Connect ONCE when app starts
  }

  ngOnDestroy() {
    this.sseService.disconnect(); // Disconnect when app closes
  }
}
