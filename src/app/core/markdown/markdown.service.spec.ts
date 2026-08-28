import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MarkdownService } from './markdown.service';

describe('MarkdownService', () => {
  let service: MarkdownService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MarkdownService);
  });

  it('renders markdown to HTML', () => {
    const html = service.toHtml('**bold** and `code`');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<code>code</code>');
  });

  it('supports GFM tables and line breaks', () => {
    const html = service.toHtml('| a | b |\n|---|---|\n| 1 | 2 |');
    expect(html).toContain('<table>');
  });

  it('strips script tags', () => {
    const html = service.toHtml('hello\n\n<script>window.pwned = true</script>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('window.pwned');
  });

  it('removes dangerous event handler attributes', () => {
    const html = service.toHtml('<img src="x" onerror="alert(1)">');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('alert');
  });

  it('blocks javascript: URLs', () => {
    const html = service.toHtml('[click](javascript:alert(1))');
    expect(html).not.toContain('javascript:');
  });

  it('returns an empty string for blank input', () => {
    expect(service.toHtml('')).toBe('');
    expect(service.toHtml('   \n  ')).toBe('');
  });

  it('highlights code blocks under an element', () => {
    const el = document.createElement('div');
    el.innerHTML = '<pre><code class="language-ts">const x: number = 1;</code></pre>';
    service.highlightAllUnder(el);
    const code = el.querySelector('code');
    expect(code?.querySelector('span.token')).not.toBeNull();
    expect(code?.className).toContain('language-ts');
  });
});
