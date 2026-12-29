import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('captcha', {
    idle: 'Choose a verification method.', pending: 'Verification in progress…',
    ready: 'Response ready to submit.', expired: 'Response expired. Try again.',
    failed: 'Verification failed. Try again.', unavailable: 'Verification unavailable.',
    cancel: 'Cancel', reset: 'Reset',
});

export const text = (key: string) => uiString('captcha', key);
