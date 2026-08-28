import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-progress-bar',
  template: `
    <div
      role="progressbar"
      [attr.aria-valuenow]="percent()"
      [attr.aria-valuemin]="0"
      [attr.aria-valuemax]="100"
      [attr.aria-label]="label()"
      class="bg-surface-muted h-2 w-full overflow-hidden rounded-full"
    >
      <div
        class="bg-accent h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
        [style.width.%]="percent()"
      ></div>
    </div>
  `,
})
export class ProgressBar {
  readonly value = input(0);
  readonly max = input(100);
  readonly label = input<string | null>(null);

  protected readonly percent = computed(() => {
    const max = this.max() > 0 ? this.max() : 100;
    return Math.min(100, Math.max(0, (this.value() / max) * 100));
  });
}
