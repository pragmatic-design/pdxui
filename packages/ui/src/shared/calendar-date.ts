import { getDaysInMonth } from '@pdxui/core';

/** A civil date consumed by the calendar engine, before formatting it with Intl. */
export function calendarDate(value: string): boolean {
    const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
    if (!parts) return false;
    const [, year, month, day] = parts.map(Number);
    return month >= 1 && month <= 12 && day >= 1 && day <= getDaysInMonth(year, month);
}
