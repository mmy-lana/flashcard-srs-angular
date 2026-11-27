import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Button } from '../../shared/atoms/button/button';
import { EmptyState } from '../../shared/molecules/empty-state/empty-state';

@Component({
  selector: 'app-not-found-page',
  imports: [Button, EmptyState],
  template: `
    <div class="flex min-h-[60dvh] items-center justify-center">
      <app-empty-state
        icon="alert"
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        [headingLevel]="1"
      >
        <app-button leadingIcon="home" (clicked)="goHome()">Back to dashboard</app-button>
      </app-empty-state>
    </div>
  `,
})
export class NotFoundPage {
  private readonly router = inject(Router);

  protected goHome(): void {
    this.router.navigate(['/dashboard']);
  }
}
