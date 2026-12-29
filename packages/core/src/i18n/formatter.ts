import { formatNumber, formatDate, formatRelative } from './format';
import { formatLocalMessage } from './translate';

/** Local formatting for a preview, document or workspace with its own language. */
export interface LocaleFormatter {
    number(value: number, options?: Intl.NumberFormatOptions): string;
    date(value: Date | string | number, options?: Intl.DateTimeFormatOptions): string;
    relative(value: number, unit: Intl.RelativeTimeFormatUnit): string;
    message(text: string, params: Record<string, unknown>): string;
}

/**
 * Format values for one locale without changing the app language. Pass a signal or getter
 * for a reactive locale. The caller supplies the message text and the document's time zone.
 */
export function createFormatter(language: string | (() => string)): LocaleFormatter {
    const read = typeof language === 'function' ? language : () => language;
    return {
        number: (value, options) => formatNumber(value, options, read()),
        date: (value, options) => formatDate(value, options, read()),
        relative: (value, unit) => formatRelative(value, unit, read()),
        message: (text, params) => formatLocalMessage(text, params, read()),
    };
}
