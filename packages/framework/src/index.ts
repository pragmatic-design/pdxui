// @pdxui/framework — meta-package that re-exports all runtime APIs.
// One install: npm i @pdxui/framework
// This root exports the API and registers no component (#1565): a signal from it costs what core's
// costs (tests/entry-cost.test.ts). An app built with the pdx() plugin gets each component it uses
// imported by the compiler; an app built without it registers every component with one import in its
// entry, `import '@pdxui/framework/ui'`.

// What an app relies on without calling anything (#1246): the stored theme restored, the start-up
// splash taken down. The pdx() plugin imports these into an app's entry when it has them; the root
// imports both, for an app built without the plugin (level 2 of the progressive levels).
import '@pdxui/core/boot/theme';
import '@pdxui/core/boot/splash';

// Core — reactivity, rendering, components, lifecycle, communication, styles
export * from '@pdxui/core';

// UI — the one value ui's root exports, from its own module: ui's root is the barrel, which registers
// every custom element. The components themselves come from @pdxui/framework/ui, or one by one from
// @pdxui/ui/<name>.
export { autoPageSize } from '@pdxui/ui/data-grid/auto-page-size';
export type { AutoPageSizeOptions } from '@pdxui/ui/data-grid/auto-page-size';

// Router — compiled route management, navigation, guards
export * from '@pdxui/router';
