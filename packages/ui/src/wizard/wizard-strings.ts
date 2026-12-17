// The wizard's own English defaults, registered when the wizard is imported, so an app that renders
// no wizard does not load them before its first paint (#1210, #1975).
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('wizard', {
    back: 'Back',
    next: 'Next',
    complete: 'Complete',
    stepOf: 'Step {current} of {total}',
    // `stepAnnounce` is said politely when the step changes.
    navigation: 'Wizard navigation', steps: 'Wizard steps', stepAnnounce: 'Step {current} of {total}: {label}',
});
