# Blocks — ready screens to copy

> Generated from `packages/blocks` by `tools/gen-catalog.mjs`. Do not edit.

A block is a composition of the library's components, copied into the app as source:
`npx pdx add <block>` writes it under `src/blocks/<block>/` (`--dir` to choose), and from then on the
files are the app's. `npx pdx add` alone lists the blocks of the installed CLI. A block's text is
`blocks.<block>.*` in the app's dictionary, English when the app has none. Start from a block when
one fits the screen; change its layout and text in the copy, never re-create it by hand.

## Legal

### `cookie-consent` — Cookie preferences

Start with optional services off. Listen for pdx-consent to start or stop each integration. These examples only record choices and never load trackers.

- Copy: `npx pdx add cookie-consent`
- Uses: `<pdx-icon>`, `<pdx-switch>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

## Navigation

### `app-frame` — App frame

The whole frame of an app: a rail with home, favourites and recents, every entry in its group and searchable, a drawer on a phone; and a bar whose preferences (interface and data language, scheme, density, theme) are each switched on and given a form by a prop.

- Copy: `npx pdx add app-frame`
- Uses: `<pdx-app-shell>`, `<pdx-avatar>`, `<pdx-dropdown-menu>`, `<pdx-flag>`, `<pdx-icon>`, `<pdx-popover>`, `<pdx-segmented>`, `<pdx-select>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-groups` — Sidebar with groups

Two levels: section headings and groups that fold, the entry of the current page marked.

- Copy: `npx pdx add sidebar-groups`
- Uses: `<pdx-icon>`, `<pdx-nav-menu>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-search` — Sidebar with search

Two levels with a box that filters the menu, the match marked and its group opened.

- Copy: `npx pdx add sidebar-search`
- Uses: `<pdx-icon>`, `<pdx-nav-menu>`, `<pdx-search-input>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-simple` — Simple sidebar

The app's name and one level of links, the entry of the current page marked.

- Copy: `npx pdx add sidebar-simple`
- Uses: `<pdx-icon>`, `<pdx-nav-menu>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-user` — Sidebar with the user

The signed-in user at the bottom: avatar, name and a menu with the profile and sign out.

- Copy: `npx pdx add sidebar-user`
- Uses: `<pdx-avatar>`, `<pdx-dropdown-menu>`, `<pdx-icon>`, `<pdx-nav-menu>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `sidebar-workspace` — Sidebar with a workspace switcher

The workspace or team the user is in at the top, switched from there, and its menu below.

- Copy: `npx pdx add sidebar-workspace`
- Uses: `<pdx-icon>`, `<pdx-nav-menu>`, `<pdx-select>`, `<pdx-sidebar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `social-links` — Social profiles

A responsive set of public profile links with local icons. Replace the sample addresses with your own accounts.

- Copy: `npx pdx add social-links`
- Uses: no library component
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

### `topbar-mobile` — Mobile top bar

A compact bar with the menu button on small screens, and the main sections in a bar at the bottom.

- Copy: `npx pdx add topbar-mobile`
- Uses: `<pdx-avatar>`, `<pdx-bottom-nav>`, `<pdx-icon>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `topbar-search` — Top bar with search

A search field that opens the command palette, on a click or Ctrl+K, with the shortcut shown.

- Copy: `npx pdx add topbar-search`
- Uses: `<pdx-avatar>`, `<pdx-command>`, `<pdx-dropdown-menu>`, `<pdx-icon>`, `<pdx-kbd>`, `<pdx-navbar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `topbar-sections` — Top bar with sections

The app's sections as tabs under its name, the current one marked, for a sidebar that changes with the section.

- Copy: `npx pdx add topbar-sections`
- Uses: `<pdx-avatar>`, `<pdx-dropdown-menu>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `topbar-simple` — Simple top bar

The app's name, its main links and the user's menu at the end.

- Copy: `npx pdx add topbar-simple`
- Uses: `<pdx-avatar>`, `<pdx-dropdown-menu>`, `<pdx-navbar>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

## Public sites

### `release-hero` — Product launch

Choose an edition, compare prices and follow its purchase link. Replace the sample paths with your own URLs before publishing.

- Copy: `npx pdx add release-hero`
- Uses: no library component
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

### `resource-library` — Resource library

Filter guides and downloads on the page, with links visible before hydration. Replace the sample paths with your own URLs before publishing.

- Copy: `npx pdx add resource-library`
- Uses: no library component
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

### `site-masthead` — Public navigation

A publication header with section links and an accessible directory that also works without JavaScript. Replace the sample paths with your own URLs before publishing.

- Copy: `npx pdx add site-masthead`
- Uses: no library component
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

### `story-page` — Article with sharing

A reading column with a sticky share rail and the publisher’s public permalink.

- Copy: `npx pdx add story-page`
- Uses: `<pdx-share>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

## Records

### `attachments-panel` — Attachments panel

A record's files: a drop zone, each upload with its progress and Cancel, the stored files with Download and Delete.

- Copy: `npx pdx add attachments-panel`
- Uses: `<pdx-button>`, `<pdx-file-upload>`, `<pdx-popconfirm>`, `<pdx-progress>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

### `file-picker` — Choose files in a dialog

Browse folders and choose files. The example uses an editable in-memory library. Pass a FileProvider, enable manage for immediate writes and handle pdx-pick for confirmed files.

- Copy: `npx pdx add file-picker`
- Uses: `<pdx-dialog>`, `<pdx-file-manager>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.3

## Results

### `result-403` — Access denied

The page for an address a guard refused: a title, the address it names, a way back.

- Copy: `npx pdx add result-403`
- Uses: `<pdx-button>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/router` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `result-404` — Page not found

The page for an address with no route: a title, a line that says so, a way back.

- Copy: `npx pdx add result-404`
- Uses: `<pdx-button>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/router` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `result-500` — Server error

The page for a load that failed: try again, the failure's id for support, a way back.

- Copy: `npx pdx add result-500`
- Uses: `<pdx-button>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/router` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `result-maintenance` — Maintenance

The page while the app is down: when it will be back, and a link to a status page.

- Copy: `npx pdx add result-maintenance`
- Uses: `<pdx-button>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `result-success` — Done

The page when something is done: a check drawn in confetti, the next step and a second one.

- Copy: `npx pdx add result-success`
- Uses: `<pdx-button>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/router` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

## Sign in & up

### `login-centered` — Sign in

A card with the email, the password, remember me and the way to a forgotten password.

- Copy: `npx pdx add login-centered`
- Uses: `<pdx-banner>`, `<pdx-button>`, `<pdx-card>`, `<pdx-checkbox>`, `<pdx-form>`, `<pdx-form-field>`, `<pdx-input>`, `<pdx-password-input>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `login-otp` — Verification code

The second step of a sign-in: the code from a message, and resend once a countdown is over.

- Copy: `npx pdx add login-otp`
- Uses: `<pdx-banner>`, `<pdx-button>`, `<pdx-card>`, `<pdx-form>`, `<pdx-form-field>`, `<pdx-otp-input>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `login-split` — Sign in beside the brand

The sign-in form beside a brand panel with a picture, the panel hidden on small screens.

- Copy: `npx pdx add login-split`
- Uses: `<pdx-banner>`, `<pdx-button>`, `<pdx-checkbox>`, `<pdx-form>`, `<pdx-form-field>`, `<pdx-input>`, `<pdx-password-input>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `login-sso` — Sign in with a provider

The app's identity providers as buttons above the email form, a provider announced by its id.

- Copy: `npx pdx add login-sso`
- Uses: `<pdx-banner>`, `<pdx-button>`, `<pdx-card>`, `<pdx-checkbox>`, `<pdx-divider>`, `<pdx-form>`, `<pdx-form-field>`, `<pdx-icon>`, `<pdx-input>`, `<pdx-password-input>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `password-reset` — Password reset

Two steps: the email to send the link to, then the new password typed twice.

- Copy: `npx pdx add password-reset`
- Uses: `<pdx-banner>`, `<pdx-button>`, `<pdx-card>`, `<pdx-form>`, `<pdx-form-field>`, `<pdx-input>`, `<pdx-password-input>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

### `signup` — Sign up

Name, email, a new password with its strength and confirmation, and the terms to accept.

- Copy: `npx pdx add signup`
- Uses: `<pdx-banner>`, `<pdx-button>`, `<pdx-card>`, `<pdx-checkbox>`, `<pdx-form>`, `<pdx-form-field>`, `<pdx-input>`, `<pdx-password-input>`
- Needs: `@pdxui/core` 1.0.0-beta.2, `@pdxui/ui` 1.0.0-beta.2

