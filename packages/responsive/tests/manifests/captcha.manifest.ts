import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) pdx-captcha';
const primary = root + ' [data-part=primary]';
const alternative = root + ' [data-part=alternative]';

export const captcha: ComponentManifest = {
    name: 'captcha',
    tag: 'pdx-captcha',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/captcha'],
    scenarios: [{
        id: 'captcha-choice',
        title: 'Choose a verification method',
        html: '<form><pdx-captcha></pdx-captcha></form>',
        setup: `const field = document.querySelector('pdx-captcha');
            field.provider = { label: 'Start challenge', mount(el) { el.textContent = 'Local challenge'; } };
            field.alternative = { label: 'Use email', mount(el) { el.textContent = 'Check your email'; } };`,
    }, {
        id: 'captcha-disabled',
        title: 'A disabled field offers no method',
        html: '<form><pdx-captcha data-test="captcha-off" disabled></pdx-captcha></form>',
        setup: `const field = document.querySelector('[data-test=captcha-off]');
            field.provider = { label: 'Start challenge', mount(el) { el.textContent = 'Local challenge'; } };
            field.alternative = { label: 'Use email', mount(el) { el.textContent = 'Check your email'; } };`,
    }],
    contracts: {
        scenarios: {
            'captcha-choice': {
                standalone: [primary, alternative].map(selector => ({
                    selector, description: 'the verification method stays usable',
                    height: { op: '>=', value: 32 }, width: { op: '>=', value: 32 },
                })),
            },
            // Natively disabled, so neither method is a tab stop, and dimmed.
            'captcha-disabled': {
                standalone: [primary, alternative].map(selector => ({
                    selector: selector + ':disabled', description: 'a disabled field takes the method out of the tab order',
                    count: { op: '==', value: 1 },
                })),
                states: [{
                    selector: primary, description: 'a disabled field dims its methods',
                    trigger: 'attribute', changes: { opacity: { op: '<', value: 1 } },
                }],
            },
        },
    },
    a11y: { scenarios: ['captcha-choice', 'captcha-disabled'] },
    isolation: { scenario: 'captcha-choice', targets: [primary, alternative].map(selector => ({ selector, tolerancePx: 1 })) },
    keyboard: [{
        scenario: 'captcha-choice', initialFocus: primary,
        steps: [{ key: 'Tab', expectFocus: alternative }, { key: 'Enter', expectFocus: alternative },
            { key: 'Escape', expectFocus: alternative }],
    }],
    visual: { scenarios: ['captcha-choice'] },
};

narrowRtl(captcha, root, primary);

export default captcha;
