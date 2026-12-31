// The messages between the playground page (routes/playground.pdx) and its preview frame
// (playground-frame/index.html, lib/playground-frame.ts).
//
// The frame is a build of its own so that the compiler and the whole of core, which a snippet may
// import from, load with the playground and not with every page of the site. The two documents talk
// only through these messages, and each side accepts them only from the other, on the site's own
// origin: the source the frame runs is what the page's textarea holds, and nothing else.

/** Page → frame: compile this source and show it, in this theme. */
export const PG_RUN = 'pdx-playground:run';
/** Page → frame: the site's theme or scheme changed; nothing to compile. */
export const PG_THEME = 'pdx-playground:theme';
/** Page → frame: prepare for editing, and discard work on an outdated source. */
export const PG_EDIT = 'pdx-playground:edit';
/** Frame → page: the preview is ready for its first source. */
export const PG_READY = 'pdx-playground:ready';
/** Frame → page: what the last run gave. */
export const PG_STATUS = 'pdx-playground:status';
/** Frame → page: the height the preview needs, in CSS pixels. */
export const PG_HEIGHT = 'pdx-playground:height';

/** The URL of the frame, the same in dev and in a build. */
export const PG_FRAME_URL = '/playground-frame/index.html';

export interface PlaygroundTheme { theme: string; scheme: string }
export interface PlaygroundRun extends PlaygroundTheme { type: typeof PG_RUN; src: string; group?: string }
export interface PlaygroundThemeChange extends PlaygroundTheme { type: typeof PG_THEME }
/** What the frame accepts. */
export type PlaygroundToFrame = PlaygroundRun | PlaygroundThemeChange | { type: typeof PG_EDIT; changed: boolean };
export interface PlaygroundStatus { type: typeof PG_STATUS; ok: boolean; status: string; error: string }
