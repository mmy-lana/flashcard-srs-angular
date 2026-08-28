import { Component, computed, inject } from '@angular/core';
import { Icon } from '../../atoms/icon/icon';
import { StreakStore } from '../../../core/store/streak.store';
import { addDays, toIsoDate } from '../../../core/util/date.util';

interface DayCell {
  iso: string;
  dayOfMonth: number;
  count: number;
  isToday: boolean;
}

@Component({
  selector: 'app-streak-calendar',
  imports: [Icon],
  template: `
    <div class="border-border bg-surface rounded-xl border p-4">
      <div class="mb-3 flex items-center justify-between gap-2">
        <h3 class="text-fg text-sm font-semibold">Study activity</h3>
        <span class="text-fg-muted flex items-center gap-1 text-xs">
          <app-icon name="fire" [size]="14" />
          <span class="tabular-nums">{{ streak().current }}</span> day streak
        </span>
      </div>

      <!-- 30-day strip: horizontally scrollable on every viewport -->
      <div
        class="-mx-1 flex touch-pan-x [scrollbar-width:thin] gap-1 overflow-x-auto overscroll-x-contain px-1 pb-2"
        role="list"
        aria-label="Last 30 days of study activity"
      >
        @for (day of last30(); track day.iso) {
          <button
            type="button"
            class="focus-visible:ring-accent flex h-11 w-11 shrink-0 touch-manipulation flex-col items-center justify-center rounded-lg text-xs tabular-nums focus-visible:ring-2 focus-visible:outline-none"
            [class.bg-accent]="day.isToday"
            [class.bg-surface-muted]="!day.isToday && day.count === 0"
            [class.bg-accent-muted]="!day.isToday && day.count > 0"
            [class.text-accent-fg]="day.isToday"
            [class.text-fg]="!day.isToday"
            [attr.aria-label]="dayLabel(day)"
          >
            <span>{{ day.dayOfMonth }}</span>
            @if (day.count > 0) {
              <span class="h-1 w-1 rounded-full bg-current opacity-70" aria-hidden="true"></span>
            } @else {
              <span class="h-1 w-1 rounded-full bg-transparent" aria-hidden="true"></span>
            }
          </button>
        }
      </div>

      <!-- Month grid: desktop only -->
      <div class="mt-2 hidden lg:block">
        <p class="text-fg-muted mb-1 text-xs font-medium">{{ monthLabel() }}</p>
        <div
          class="grid grid-cols-7 gap-1 text-center"
          role="list"
          [attr.aria-label]="monthLabel()"
        >
          @for (weekday of WEEKDAYS; track weekday) {
            <span class="text-fg-muted text-[10px] font-medium uppercase">{{ weekday }}</span>
          }
          @for (cell of monthGrid(); track cell) {
            @if (cell) {
              <span
                class="flex h-8 items-center justify-center rounded-md text-xs tabular-nums"
                [class.bg-accent]="cell.isToday"
                [class.bg-accent-muted]="!cell.isToday && cell.count > 0"
                [class.text-accent-fg]="cell.isToday"
                [class.text-fg-muted]="!cell.isToday && cell.count === 0"
                [title]="dayLabel(cell)"
              >
                {{ cell.dayOfMonth }}
              </span>
            } @else {
              <span class="h-8"></span>
            }
          }
        </div>
      </div>
    </div>
  `,
})
export class StreakCalendar {
  private readonly streakStore = inject(StreakStore);
  protected readonly streak = this.streakStore.streak;
  protected readonly WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  protected readonly last30 = computed<DayCell[]>(() => {
    const counts = new Map(this.streak().history.map((h) => [h.date, h.reviewed]));
    const today = new Date();
    const cells: DayCell[] = [];
    for (let offset = 29; offset >= 0; offset--) {
      const date = addDays(today, -offset);
      const iso = toIsoDate(date);
      cells.push({
        iso,
        dayOfMonth: date.getDate(),
        count: counts.get(iso) ?? 0,
        isToday: offset === 0,
      });
    }
    return cells;
  });

  protected readonly monthGrid = computed<(DayCell | null)[]>(() => {
    const counts = new Map(this.streak().history.map((h) => [h.date, h.reviewed]));
    const today = new Date();
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const lead = firstOfMonth.getDay();
    const cells: (DayCell | null)[] = Array.from({ length: lead }, () => null);
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(today.getFullYear(), today.getMonth(), day);
      const iso = toIsoDate(date);
      cells.push({
        iso,
        dayOfMonth: day,
        count: counts.get(iso) ?? 0,
        isToday: iso === toIsoDate(today),
      });
    }
    return cells;
  });

  protected readonly monthLabel = () =>
    new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date());

  protected dayLabel(day: DayCell): string {
    const [year, month, dayOfMonth] = day.iso.split('-').map(Number);
    const date = new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(new Date(year, month - 1, dayOfMonth));
    const label =
      day.count === 0 ? 'No reviews' : `${day.count} review${day.count === 1 ? '' : 's'}`;
    return `${date}: ${label}${day.isToday ? ' (today)' : ''}`;
  }
}
