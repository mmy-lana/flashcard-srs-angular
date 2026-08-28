import { Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SettingsStore } from './core/store/settings.store';
import type { ResolvedTheme } from './core/store/settings.store';

const THEME_COLOR_LIGHT = '#ffffff';
const THEME_COLOR_DARK = '#0f172a';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  template: `<router-outlet />`,
})
export class App {
  private readonly settingsStore = inject(SettingsStore);

  constructor() {
    effect(() => {
      const theme = this.settingsStore.resolvedTheme();
      const html = document.documentElement;
      html.classList.toggle('dark', theme === 'dark');
      html.style.colorScheme = theme;
      this.updateThemeColor(theme);
    });
  }

  private updateThemeColor(theme: ResolvedTheme): void {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT);
  }
}
