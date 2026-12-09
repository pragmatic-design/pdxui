// Props a component declares and deliberately does not read, by `tag.prop`, with the reason.
//
// One registry for the two scans that judge an unread prop, props-are-read.test.ts and
// no-dead-props.test.ts: two lists let a prop pass one by being listed and the other by a local
// variable that happened to share its name (pdx-form-section's `name` did, while it was TypeScript).
// props-are-read.test.ts also fails when an entry here no longer applies.

// pdx-form-section's `name`, the first entry, now names the section's <fieldset> (#1271).
export const NOT_READ: Record<string, string> = {
    // The item is the key, not the one that matches it: the menu around it compares each item's
    // `value` (or its label) with its own `value` to know which panel is open (#1701). A property
    // the item exposed instead would not exist yet when the menu, connected first, reads it.
    'pdx-navigation-menu-item.value': 'read by the pdx-navigation-menu around it: the item\'s key in the menu\'s value',
};
