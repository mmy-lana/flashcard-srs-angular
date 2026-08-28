import { Directive, ElementRef, inject, OnDestroy, OnInit } from '@angular/core';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function isVisible(element: Element): boolean {
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) =>
    isVisible(el),
  );
}

/** Traps Tab focus within the host element and focuses the first focusable. */
@Directive({
  selector: '[appFocusTrap]',
})
export class FocusTrapDirective implements OnInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Tab') {
      return;
    }
    const focusables = getFocusable(this.el.nativeElement);
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    const isInside = this.el.nativeElement.contains(active);
    if (event.shiftKey && (!isInside || active === first)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (!isInside || active === last)) {
      event.preventDefault();
      first.focus();
    }
  };

  ngOnInit(): void {
    this.el.nativeElement.addEventListener('keydown', this.onKeydown);
    const first = getFocusable(this.el.nativeElement)[0];
    first?.focus();
  }

  ngOnDestroy(): void {
    this.el.nativeElement.removeEventListener('keydown', this.onKeydown);
  }
}
