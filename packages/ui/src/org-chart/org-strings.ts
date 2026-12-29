import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('org-chart', {
    label: 'Organization chart', search: 'Find a colleague', none: 'No matches',
    chart: 'Chart', outline: 'Outline', horizontal: 'Horizontal', vertical: 'Vertical',
    pan: 'Pan', panHint: 'Pan (hold Space and drag)',
    smaller: 'Zoom out', larger: 'Zoom in', fit: 'Fit to view', locate: 'Locate selection',
    expand: 'Expand', collapse: 'Collapse', reports: 'Direct reports', empty: 'No people',
    add: 'Add report', newRoot: 'Add root', name: 'Name', role: 'Role', create: 'Create', cancel: 'Cancel',
    move: 'Move', moveHere: 'Move here', root: 'Move to root', undo: 'Undo', redo: 'Redo',
    save: 'Save changes', retry: 'Retry', more: 'Load more', loading: 'Loading', export: 'Export CSV',
    invalid: 'Check the IDs and reporting lines. Include all managers in the loaded rows.',
    refused: 'This change is not allowed.', failed: 'Could not load or save the directory.',
    moving: 'Select a new manager for', inspect: 'Select', manager: 'Manager',
});
