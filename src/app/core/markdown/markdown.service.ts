import { Injectable } from '@angular/core';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import Prism from 'prismjs';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-json';

@Injectable({ providedIn: 'root' })
export class MarkdownService {
  /**
   * Renders markdown to sanitized HTML. Order matters: parse first, then
   * DOMPurify-sanitize. Prism highlighting is applied separately on the
   * rendered DOM (never on a raw string).
   */
  toHtml(markdown: string): string {
    const trimmed = markdown.trim();
    if (trimmed.length === 0) {
      return '';
    }
    const rawHtml = marked.parse(trimmed, { gfm: true, breaks: true }) as string;
    return DOMPurify.sanitize(rawHtml, { USE_PROFILES: { html: true } });
  }

  /** Runs Prism over the language-tagged code blocks inside a rendered container. */
  highlightAllUnder(element: HTMLElement): void {
    Prism.highlightAllUnder(element);
  }
}
