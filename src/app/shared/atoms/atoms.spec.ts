import { Component } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Button } from './button/button';
import { Icon } from './icon/icon';
import { IconButton } from './icon-button/icon-button';
import { Modal } from './modal/modal';

@Component({
  imports: [Button, IconButton, Modal],
  template: `
    <button (click)="open = true" data-testid="trigger">Open</button>
    <app-modal [open]="open" label="Confirm" (dismissed)="open = false">
      <button type="button" data-testid="inner">Inner button</button>
      <a href="#" data-testid="link">Link</a>
    </app-modal>
  `,
})
class ModalHarness {
  open = false;
}

describe('Modal', () => {
  it('focuses the first focusable and traps Tab within the dialog', async () => {
    const user = userEvent.setup();
    await render(ModalHarness);
    await user.click(screen.getByTestId('trigger'));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    // First interactive element (the header close button) receives focus.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));

    // Tab from the last element wraps to the first.
    screen.getByTestId('link').focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));
  });

  it('closes on Escape and restores body scroll', async () => {
    const user = userEvent.setup();
    await render(ModalHarness);
    await user.click(screen.getByTestId('trigger'));
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on backdrop click', async () => {
    const user = userEvent.setup();
    await render(ModalHarness);
    await user.click(screen.getByTestId('trigger'));
    await user.click(document.querySelector('[data-testid="modal-backdrop"]') as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Icon', () => {
  it('renders a decorative svg with explicit dimensions', async () => {
    await render(`<app-icon name="search" [size]="24" />`, { imports: [Icon] });
    const svg = document.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('24');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('IconButton', () => {
  it('requires an accessible label', async () => {
    await render(`<app-icon-button icon="trash" label="Delete card" />`, { imports: [IconButton] });
    expect(screen.getByRole('button', { name: 'Delete card' })).toBeTruthy();
  });
});

describe('Button', () => {
  it('emits click events and disables while loading', async () => {
    const user = userEvent.setup();
    let clicks = 0;
    await render(`<app-button (clicked)="onClick()" [loading]="true">Save</app-button>`, {
      imports: [Button],
      componentProperties: { onClick: () => (clicks += 1) },
    });
    const button = screen.getByRole('button', { name: /Save/ });
    expect(button.getAttribute('aria-busy')).toBe('true');
    await user.click(button);
    expect(clicks).toBe(0);
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
