import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardStore } from '../../core/store/card.store';
import { DeckStore } from '../../core/store/deck.store';
import { SettingsPage } from './settings.page';

describe('SettingsPage data tools', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:fake'),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('exports the current decks and cards as JSON and reports success', async () => {
    const user = userEvent.setup();
    await render(SettingsPage);

    const deckStore = TestBed.inject(DeckStore);
    const cardStore = TestBed.inject(CardStore);
    deckStore.add({ name: 'Spanish Basics', description: '', color: 'pastel-rose', tags: [] });
    cardStore.add({ deckId: deckStore.decks()[0].id, front: 'hola', back: 'hello', tags: [] });

    await user.click(screen.getByRole('tab', { name: 'Data & tools' }));
    await user.click(screen.getByRole('button', { name: 'Export JSON' }));

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toContain('JSON backup downloaded');
  });

  it('syncs the active tab to the URL query parameter', async () => {
    const user = userEvent.setup();
    await render(SettingsPage, {
      routes: [{ path: 'settings', component: SettingsPage }],
      route: 'settings',
    });
    const router = TestBed.inject(Router);
    await user.click(screen.getByRole('tab', { name: 'Data & tools' }));
    expect(router.url).toContain('tab=data');
  });

  it('resets storage and reloads the four starter decks with seeded flag set', async () => {
    const user = userEvent.setup();
    await render(SettingsPage);

    const deckStore = TestBed.inject(DeckStore);
    const cardStore = TestBed.inject(CardStore);
    // Pre-populate with user data to prove it is wiped.
    deckStore.add({ name: 'My Deck', description: '', color: 'pastel-lavender', tags: [] });
    cardStore.add({ deckId: deckStore.decks()[0].id, front: 'q', back: 'a', tags: [] });
    await TestBed.flushEffects();

    await user.click(screen.getByRole('tab', { name: 'Data & tools' }));
    await user.click(screen.getByRole('button', { name: /Reset & Load Starter Decks/ }));

    expect(deckStore.decks()).toHaveLength(4);
    expect(cardStore.cards()).toHaveLength(64);
    expect(window.localStorage.getItem('flashcard-srs.seeded')).not.toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Reset complete');
  });
});
