// The built-in validators' messages follow the library's language (#1996).
//
// "This field is required" stayed in English in an app with a language pack installed: the packs carried
// no validation strings, and `installUiLocales` never reached `setValidationLocale`. The messages are now
// component strings of `validation`, read through the same layers as every other library string: an
// app's own resolver, then an app's override, then the shipped language, then the English default.

import { describe, it, expect, afterEach } from 'vitest';
import { required, minLength, max } from '../src/form/validators';
import { setValidationLocale, clearValidationLocale, resolveValidationMessage } from '../src/form/validation-i18n';
import { setLibraryLocale, setComponentStrings, clearComponentStrings, componentStringDefaults } from '../src/i18n/component-strings';

afterEach(() => {
    clearValidationLocale();
    clearComponentStrings();
    setLibraryLocale(null);
});

const GERMAN = { validation: { required: 'Pflichtfeld', minLength: 'Mindestens {min} Zeichen', max: 'Der größte Wert ist {max}' } };

describe('validation messages and the library language', () => {
    it('stay in English with no language installed', () => {
        expect(resolveValidationMessage(required()(''))).toBe('This field is required');
        expect(resolveValidationMessage(minLength(3)('ab'))).toBe('Minimum 3 characters');
    });

    it('register their English as the strings of `validation`, so a language pack can be checked against them', () => {
        resolveValidationMessage(required()(''));
        expect(componentStringDefaults().validation).toMatchObject({ required: 'This field is required', minLength: 'Minimum {min} characters' });
    });

    it('come out in the installed language, with their placeholders filled', () => {
        setLibraryLocale(GERMAN);
        expect(resolveValidationMessage(required()(''))).toBe('Pflichtfeld');
        expect(resolveValidationMessage(minLength(3)('ab'))).toBe('Mindestens 3 Zeichen');
        expect(resolveValidationMessage(max(9)(10))).toBe('Der größte Wert ist 9');
    });

    it('an app override wins over the language, and an app resolver over both', () => {
        setLibraryLocale(GERMAN);
        setComponentStrings('validation', { required: 'Pflicht!' });
        expect(resolveValidationMessage(required()(''))).toBe('Pflicht!');
        setValidationLocale((key) => (key === 'validation.required' ? 'Vom Resolver' : undefined));
        expect(resolveValidationMessage(required()(''))).toBe('Vom Resolver');
    });

    it('a message written by the app is shown as written, in any language', () => {
        setLibraryLocale(GERMAN);
        expect(resolveValidationMessage(required('Name, please')(''))).toBe('Name, please');
        expect(resolveValidationMessage(max(9, 'validation.ageMax')(10))).toBe('validation.ageMax');
    });
});
