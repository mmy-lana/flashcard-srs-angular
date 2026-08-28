import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppShell } from '../shared/organisms/app-shell/app-shell';

/**
 * Route layout wrapping the app shell around the routed page content.
 * The study session route intentionally renders outside this shell.
 */
@Component({
  selector: 'app-default-layout',
  imports: [AppShell, RouterOutlet],
  template: `
    <app-shell>
      <router-outlet />
    </app-shell>
  `,
})
export class DefaultLayoutTemplate {}
