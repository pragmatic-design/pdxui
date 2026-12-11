/**
 * PDX_PROP_DATA_NAME (#1878): a prop or a model whose attribute starts with `data-`.
 *
 * A binding `:data-x="…"` writes the dataset on every element, a component's included
 * (`isAttributeBinding` in codegen-template-inline.ts, as core's `bindProperty` does). So no binding
 * reaches such a prop's property: an array or an object arrives through `setAttribute`, as a string.
 * The binding rule stays; the declaration is the one that is said.
 */

import type { ValidationWarning } from './validate';
import { camelToKebab } from './codegen-attribute-forms';

/** The warning for a prop or a model whose public name makes a `data-…` attribute, or null. */
export function propDataNameWarning(rune: 'prop' | 'model', publicName: string): ValidationWarning | null {
    // Match: `data` followed by an upper-case letter, the camelCase of a `data-…` attribute.
    // `data` (attribute `data`) and `database` (attribute `database`) are not one.
    if (!/^data[A-Z]/.test(publicName)) return null;
    const attribute = camelToKebab(publicName);
    const rest = publicName.slice(4);
    return {
        code: 'PDX_PROP_DATA_NAME',
        severity: 'warn',
        message: `@${rune} '${publicName}': its attribute is '${attribute}', and a binding \`:${attribute}="…"\` writes a data- attribute, as a string: an array or an object never reaches the property.`,
        hint: `Rename the ${rune} to a name that does not start with data, e.g. @${rune} ${rest.charAt(0).toLowerCase()}${rest.slice(1)}: …;`,
    };
}
