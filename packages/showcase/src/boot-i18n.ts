import { setupI18n } from './i18n';

export { localeReady, stringsReady, ensureSections } from './i18n';

// Initialize before the root upgrades. The server and the default locale
// install their component strings synchronously.
void setupI18n();
