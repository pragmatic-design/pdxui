// `@lazy pdx-icon;` (#1778): a tag the component loads itself. Its template renders it as markup, on the
// server and in the browser, and auto-import leaves it out (`injectComponentImports`); the component's
// script loads the definition where it needs it.

import type { ValidationWarning } from './compiler/validate';
import { stripHtmlComments } from './plugin-utils';

/** PDX_LAZY_UNUSED for each `@lazy` tag that no element of the template names. */
export function checkLazyTagsUsed(lazyTags: readonly string[], templateContent: string): ValidationWarning[] {
    if (lazyTags.length === 0) return [];
    // A tag named in a comment is not a tag used.
    const template = stripHtmlComments(templateContent);
    return lazyTags
        // Match: the tag opening an element, `<pdx-icon` and not `<pdx-icon-set`.
        .filter((tag) => !new RegExp(`<${tag}(?![\\w-])`, 'i').test(template))
        .map((tag) => ({
            code: 'PDX_LAZY_UNUSED',
            severity: 'warn' as const,
            message: `@lazy '${tag}' names a tag the template does not render: @lazy is for a tag the template writes and the script loads.`,
            hint: `Render <${tag}> in the template, or remove it from @lazy.`,
        }));
}
