import { Routes } from '@angular/router';
import { DefaultLayoutTemplate } from './templates/default-layout.template';

/**
 * All routes are lazy-loaded standalone pages. Routes under the empty path
 * render inside the app shell; the study session route renders full-bleed
 * outside the shell (layout-less) for focus isolation.
 */
export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },

  // Standalone, layout-less study routes MUST precede the '' parent so the
  // parent's (now root-level) wildcard cannot trap them.
  {
    path: 'decks/:id/study',
    loadComponent: () =>
      import('./features/study/study-session.page').then((m) => m.StudySessionPage),
  },
  {
    path: 'study',
    loadComponent: () =>
      import('./features/study/study-session.page').then((m) => m.StudySessionPage),
  },

  {
    path: '',
    component: DefaultLayoutTemplate,
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'decks',
        loadComponent: () =>
          import('./features/decks/decks-list.page').then((m) => m.DecksListPage),
      },
      {
        path: 'decks/:id/cards/new',
        loadComponent: () => import('./features/cards/card-form.page').then((m) => m.CardFormPage),
      },
      {
        path: 'decks/:id/cards/:cardId',
        loadComponent: () => import('./features/cards/card-form.page').then((m) => m.CardFormPage),
      },
      {
        path: 'decks/:id',
        loadComponent: () =>
          import('./features/decks/deck-detail.page').then((m) => m.DeckDetailPage),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'not-found',
        loadComponent: () =>
          import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
      },
      // NOTE: no '**' child here — hoisted to root level below.
    ],
  },

  // Root-level catch-all, declared LAST so every explicit route wins first.
  { path: '**', redirectTo: '/not-found' },
];
