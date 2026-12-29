import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('speech-button', {
    start: 'Dictate', stop: 'Finish', cancel: 'Cancel dictation', listening: 'Listening…', stopping: 'Finishing…',
    inserted: 'Text inserted', complete: 'Dictation complete', cancelled: 'Dictation cancelled',
    unavailable: 'Choose an editable text field first.', changed: 'Field changed. No text inserted.',
    limit: 'The result exceeds the character limit.', unsupported: 'Dictation unavailable. Type instead.',
    denied: 'Microphone access denied. You can still type.', silent: 'No speech detected. Try again.',
    failed: 'Dictation failed. Try again or type instead.',
});

export const text = (key: string) => uiString('speech-button', key);
