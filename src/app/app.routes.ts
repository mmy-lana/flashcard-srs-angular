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
    title: 'Study · Flashcard SRS',
    loadComponent: () =>
      import('./features/study/study-session.page').then((m) => m.StudySessionPage),
  },
  {
    path: 'study',
    title: 'Study · Flashcard SRS',
    loadComponent: () =>
      import('./features/study/study-session.page').then((m) => m.StudySessionPage),
  },

  {
    path: '',
    component: DefaultLayoutTemplate,
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard · Flashcard SRS',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'decks',
        title: 'Decks · Flashcard SRS',
        loadComponent: () =>
          import('./features/decks/decks-list.page').then((m) => m.DecksListPage),
      },
      {
        path: 'decks/:id/cards/new',
        title: 'New Card · Flashcard SRS',
        loadComponent: () => import('./features/cards/card-form.page').then((m) => m.CardFormPage),
      },
      {
        path: 'decks/:id/cards/:cardId',
        title: 'Edit Card · Flashcard SRS',
        loadComponent: () => import('./features/cards/card-form.page').then((m) => m.CardFormPage),
      },
      {
        path: 'decks/:id',
        title: 'Deck · Flashcard SRS',
        loadComponent: () =>
          import('./features/decks/deck-detail.page').then((m) => m.DeckDetailPage),
      },
      {
        path: 'settings',
        title: 'Settings · Flashcard SRS',
        loadComponent: () =>
          import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'not-found',
        title: 'Page Not Found · Flashcard SRS',
        loadComponent: () =>
          import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
      },
      // NOTE: no '**' child here — hoisted to root level below.
    ],
  },

  // Root-level catch-all, declared LAST so every explicit route wins first.
  { path: '**', redirectTo: '/not-found' },
];
