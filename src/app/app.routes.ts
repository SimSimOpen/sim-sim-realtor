import { Routes } from '@angular/router';
import { Auth } from './pages/auth/auth';
import { adminOnlyGuard, authGuard, guestGuard } from './account/auth.guard';

export const routes: Routes = [
  {
    path: '',
    component: Auth,
    canActivate: [guestGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/auth/auth').then((m) => m.Auth),
      },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layouts/agent-main/agent-main').then((m) => m.AgentMain),
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'products',
        loadComponent: () => import('./pages/products/products').then((m) => m.Products),
      },
      {
        path: 'properties',
        loadComponent: () => import('./pages/properties/properties').then((m) => m.Properties),
      },
      {
        path: 'cars',
        loadComponent: () => import('./pages/cars/cars').then((m) => m.Cars),
      },
      {
        path: 'second-hand',
        loadComponent: () => import('./pages/second-hand/second-hand').then((m) => m.SecondHand),
      },
      {
        path: 'services',
        loadComponent: () => import('./pages/services/services').then((m) => m.Services),
      },
      {
        path: 'agents',
        canActivate: [adminOnlyGuard],
        loadComponent: () => import('./pages/agents/agents').then((m) => m.Agents),
      },
      {
        path: 'reports',
        loadComponent: () => import('./pages/reports/reports').then((m) => m.ReportsComponent),
      },
      {
        path: 'complaints',
        canActivate: [adminOnlyGuard],
        loadComponent: () => import('./pages/complaints/complaints').then((m) => m.Complaints),
      },
      {
        path: 'bookings',
        loadComponent: () => import('./pages/bookings/bookings').then((m) => m.Bookings),
      },
      {
        path: 'messages',
        loadComponent: () => import('./pages/messages/messages').then((m) => m.Messages),
      },
      {
        path: 'statistics',
        loadComponent: () => import('./pages/statistics/statistics').then((m) => m.Statistics),
      },
      {
        path: 'analytics',
        loadComponent: () => import('./pages/analytics/analytics').then((m) => m.Analytics),
      },
      {
        path: 'settings',
        loadComponent: () => import('./pages/settings/settings').then((m) => m.Settings),
      },
    ],
  },
  {
    path: 'mobile',
    loadComponent: () => import('./layouts/mobile/mobile').then((m) => m.Mobile),
    children: [
      {
        path: 'camera',
        loadComponent: () =>
          import('./components/mobile-camera-upload/mobile-camera-upload').then(
            (m) => m.MobileCameraUpload,
          ),
      },
      {
        path: 'done',
        loadComponent: () =>
          import('./components/close-manually/close-manually').then((m) => m.CloseManually),
      },
    ],
  },
];
