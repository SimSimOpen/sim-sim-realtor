import { Injectable, signal } from '@angular/core';

/** Shell state shared by the header and sidebar: on narrow screens the sidebar is a drawer. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  readonly sidebarOpen = signal(false);

  toggleSidebar() {
    this.sidebarOpen.update((open) => !open);
  }

  closeSidebar() {
    this.sidebarOpen.set(false);
  }
}
