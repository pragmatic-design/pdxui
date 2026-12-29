// i18n — barrel export for @pdxui/core/i18n sub-path

// Locale management
export { getLocale, setLocale, getSupportedLocales, initI18n, resetI18n } from './locale';
export type { I18nConfig } from './locale';

// Translation
export { $t, formatMessage, loadTranslations, setFallbackLocale, getTranslation, clearTranslations } from './translate';
export type { PdxMessages, PdxMessageKey } from './translate';

// ICU validation (build-time tooling)
export { validateIcu } from './validate-icu';

// Formatting
export { numberInputFormat, type NumberInputFormat } from './number-input';
export { dateInputFormat, type DateInputFormat } from './date-input';
export { createFormatter } from './formatter';
export type { LocaleFormatter } from './formatter';
export { $n, $d, $r, clearFormatCache } from './format';
export { defineFormats, numberFormatOptions, dateFormatOptions } from './named-formats';
export type { NamedFormats } from './named-formats';

// Loader
export { createI18nLoader, isLocaleLoaded, clearLoadedLocales } from './loader';
export type { LoaderConfig, I18nLoader } from './loader';
