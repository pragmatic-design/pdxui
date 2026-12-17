// The English defaults of 'notification-center', registered when the module that reads them loads, so an app
// that renders none of it does not load them before its first paint (#1975). The skill's
// component-strings.md lists every key from these modules; a language pack overrides them by key.
import { registerComponentStrings } from '@pdxui/core';

// pdx-notification-center (#1700): `label` names the bell and the panel; `bellUnread` is the
// bell's name while some are unread, `{n}` how many; `arrived` is announced when one comes in.
registerComponentStrings('notification-center', {
    label: 'Notifications', bellUnread: 'Notifications, {n} unread', markAll: 'Mark all as read',
    filter: 'Show', all: 'All', unread: 'Unread', today: 'Today', yesterday: 'Yesterday',
    empty: 'No notifications', emptyUnread: 'No unread notifications', loading: 'Loading…',
    remove: 'Remove {title}', arrived: 'New notification: {title}',
});
