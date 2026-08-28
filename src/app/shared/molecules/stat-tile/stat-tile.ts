import { Component, input } from '@angular/core';
import { Icon } from '../../atoms/icon/icon';
import type { IconName } from '../../atoms/icon/icon';
import { Surface } from '../../atoms/surface/surface';

@Component({
  selector: 'app-stat-tile',
  imports: [Surface, Icon],
  template: `
    <app-surface [padding]="'md'" class="flex h-full flex-col">
      <div class="text-fg-muted flex items-center gap-2">
        <app-icon [name]="icon()" [size]="18" />
        <span class="text-xs font-medium tracking-wide uppercase">{{ label() }}</span>
      </div>
      <p class="text-fg mt-2 text-2xl font-semibold [text-wrap:balance] tabular-nums">
        {{ value() }}
      </p>
    </app-surface>
  `,
})
export class StatTile {
  readonly icon = input<IconName>('info');
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
}
