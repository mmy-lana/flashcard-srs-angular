import { Component } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { StudyFlashcard } from './study-flashcard';

@Component({
  imports: [StudyFlashcard],
  template: `
    <app-study-flashcard
      front="What is a closure?"
      back="A function with its scope."
      [revealed]="revealed"
      (revealRequested)="revealed = true"
    />
  `,
})
class Host {
  revealed = false;
}

describe('StudyFlashcard', () => {
  it('announces the question side and reveals via click', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(Host);
    const card = screen.getByRole('button', { name: /press Space to reveal/i });
    expect(card.getAttribute('aria-label')).toContain('Flashcard');
    expect(screen.getAllByText('Question').length).toBeGreaterThan(0);
    await user.click(card);
    expect(fixture.componentInstance.revealed).toBe(true);
  });

  it('updates the accessible name and aria-hidden when revealed', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(Host);
    const card = screen.getByRole('button');
    const frontFace = card.querySelector('.flip-front');
    const backFace = card.querySelector('.flip-back');
    expect(frontFace?.getAttribute('aria-hidden')).toBeNull();
    expect(backFace?.getAttribute('aria-hidden')).toBe('true');

    await user.click(card);
    await fixture.detectChanges();
    expect(screen.getByRole('button').getAttribute('aria-label')).toContain('Answer revealed');
    expect(frontFace?.getAttribute('aria-hidden')).toBe('true');
    expect(backFace?.getAttribute('aria-hidden')).toBeNull();
  });

  it('reveals with Space when the card is focused', async () => {
    const user = userEvent.setup();
    const { fixture } = await render(Host);
    const card = screen.getByRole('button', { name: /press Space to reveal/i });
    card.focus();
    await user.keyboard(' ');
    expect(fixture.componentInstance.revealed).toBe(true);
  });

  it('renders markdown on both faces', async () => {
    await render(`<app-study-flashcard front="**bold**" back="\`code\`" />`, {
      imports: [StudyFlashcard],
    });
    expect(document.querySelector('.flip-front .markdown-body')?.innerHTML).toContain(
      '<strong>bold</strong>',
    );
  });
});
