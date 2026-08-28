const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Local start-of-day for a given date (time components zeroed). */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Adds whole days to a date, preserving local day granularity. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Formats a date as a start-of-day ISO string (YYYY-MM-DD, local timezone). */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses a YYYY-MM-DD string into a local start-of-day Date. */
export function parseIsoDate(iso: string): Date {
  if (!ISO_DATE_PATTERN.test(iso)) {
    throw new Error(`Invalid ISO date string: "${iso}"`);
  }
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** True when the given ISO due date is on or before today. */
export function isDueDate(due: string, today: Date): boolean {
  return parseIsoDate(due).getTime() <= startOfDay(today).getTime();
}
