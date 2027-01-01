// A `radio` field of a schema is a pdx-radio-group, whose choices are the `<pdx-radio>` elements it
// holds. The form handed it the field's `options` as a property the group does not have, and the
// field was drawn as a group with no choice in it.

import { it, expect } from 'vitest';
import { tick } from './helpers';
import '../../src/form-template/full';

type Form = HTMLElement & { schema: unknown };

it('a radio field draws one radio for each of its options, in its group', async () => {
    const form = document.createElement('pdx-form-template') as Form;
    form.schema = { fields: [{ name: 'plan', label: 'Plan', type: 'radio', options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] }] };
    document.body.appendChild(form);
    await tick(40);
    const radios = [...form.querySelectorAll<HTMLElement & { value: string; label: string }>('pdx-radio-group pdx-radio')];
    expect(radios.map((radio) => [radio.value, radio.label])).toEqual([['free', 'Free'], ['pro', 'Pro']]);
    for (const radio of radios) expect(radio.querySelector('input[type="radio"]'), radio.value).not.toBeNull();
    form.remove();
});
