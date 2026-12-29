import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('knowledge-graph', {
    label: 'Knowledge graph', map: 'Map', list: 'List', search: 'Find a note or source', noMatches: 'No matches',
    all: 'All relationships', link: 'Link', similarity: 'Similarity', provenance: 'Source',
    empty: 'No notes to show.', loading: 'Loading notes…', error: 'Could not load notes.',
    retry: 'Try again', explore: 'Explore a note', hint: 'Select a note to see its connections and sources.',
    pin: 'Trace from here', clear: 'Clear trace', target: 'Choose a destination', noRoute: 'No path in the current data.',
    focus: 'Show neighbours', overview: 'Show all', depth: 'Depth', path: 'Path', related: 'Connections',
    none: 'No connections', source: 'Origin', expand: 'Load neighbours', cancel: 'Cancel load', more: 'Show more',
    smaller: 'Zoom out', larger: 'Zoom in', fit: 'Fit', locate: 'Locate selection',
    notes: 'Notes', edges: 'Links', partial: 'Partial view', previous: 'Previous', next: 'Next',
    incoming: 'Incoming', outgoing: 'Outgoing', both: 'Both directions',
});

export const text = (key: string) => uiString('knowledge-graph', key);
