// The narrowest consumer without the compiler: the foundations, one theme and one component, nothing
// else of the design system. Plain `createElement`, so the app needs no JSX plugin: what it tests is
// the packages as a bundler without pdx() resolves them.
import '@pdxui/design/base';
import '@pdxui/design/themes/neutral';
import '@pdxui/ui/button';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')).render(
    createElement('pdx-button', { variant: 'primary', 'data-test': 'btn' }, 'Save'),
);
