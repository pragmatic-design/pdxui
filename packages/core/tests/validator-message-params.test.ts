// A validator given its own message key keeps its parameters (#1514).
//
// `min(1, 'validation.ageMin')` is the documented way to translate a rule's message under an app's own
// key; the rule returned the bare key, so the locale resolver got no `{ min }` and the showcase's Age
// field read "Must be at least ?". The message now carries the bound whatever its key.

import { describe, it, expect, afterEach } from 'vitest';
import { min, max, minLength, maxLength } from '../src/form/validators';
import { setValidationLocale, clearValidationLocale, resolveValidationMessage } from '../src/form/validation-i18n';

afterEach(() => clearValidationLocale());

describe('a validator with its own message key', () => {
    it('hands the resolver its bound', () => {
        setValidationLocale((key, params) => key === 'k'
            ? `bound ${String(params?.min ?? params?.max ?? '?')}`
            : undefined);
        expect(resolveValidationMessage(min(1, 'k')(0))).toBe('bound 1');
        expect(resolveValidationMessage(max(9, 'k')(10))).toBe('bound 9');
        expect(resolveValidationMessage(minLength(3, 'k')('ab'))).toBe('bound 3');
        expect(resolveValidationMessage(maxLength(5, 'k')('abcdef'))).toBe('bound 5');
    });

    it('renders a plain-text message as written, with or without a resolver', () => {
        expect(resolveValidationMessage(min(1, 'Too small')(0))).toBe('Too small');
        setValidationLocale(() => undefined);
        expect(resolveValidationMessage(max(1, 'Too big')(2))).toBe('Too big');
    });
});
