import {
  AfterViewChecked,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { MarkdownService } from '../../../core/markdown/markdown.service';

/**
 * Renders markdown as sanitized HTML with Prism syntax highlighting.
 * Content is DOMPurify-sanitized by MarkdownService first; the result is
 * rendered via bypassSecurityTrustHtml (justified: already sanitized), which
 * preserves Prism's class attributes for token styling.
 */
@Component({
  selector: 'app-markdown-renderer',
  template: `
    <div
      class="markdown-body [overflow-wrap:anywhere] break-words"
      [innerHTML]="trustedHtml()"
      #container
    ></div>
  `,
})
export class MarkdownRenderer implements AfterViewChecked {
  readonly content = input.required<string>();
  private readonly markdown = inject(MarkdownService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');
  private lastHighlighted = '';

  protected readonly trustedHtml = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(this.markdown.toHtml(this.content())),
  );

  ngAfterViewChecked(): void {
    const el = this.container().nativeElement;
    const current = el.innerHTML;
    if (current === this.lastHighlighted) {
      return;
    }
    this.lastHighlighted = current;
    if (current.trim().length === 0) {
      return;
    }
    this.markdown.highlightAllUnder(el);
    this.lastHighlighted = el.innerHTML;
  }
}
