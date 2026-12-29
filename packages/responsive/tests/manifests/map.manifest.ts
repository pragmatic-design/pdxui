import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) pdx-map';
const toggle = root + ' [data-part=toggle]';
const first = root + ' [data-place=park]';

export const map: ComponentManifest = {
    name: 'map',
    tag: 'pdx-map',
    tier: '6',
    status: 'wip',
    imports: ['@pdxui/ui/map'],
    scenarios: [{
        id: 'map-directory',
        title: 'Find a meeting place',
        html: '<pdx-map provider="openstreetmap" label="City walks" selected="park"></pdx-map>',
        setup: `document.querySelector('pdx-map').items = [
            { id: 'park', label: 'Sempione Park', description: 'Main entrance', lat: 45.472, lng: 9.177 },
            { id: 'castle', label: 'Sforza Castle', description: 'Courtyard', lat: 45.470, lng: 9.179 }
        ];`,
    }],
    contracts: {
        scenarios: {
            'map-directory': {
                standalone: [toggle, first].map(selector => ({
                    selector, description: 'the directory stays usable without loading tiles',
                    height: { op: '>=', value: 32 }, width: { op: '>=', value: 32 },
                })),
                composition: [{
                    description: 'the map opt-in and directory have distinct targets',
                    parent: root, children: { toggle, first },
                    relations: [{ description: 'separate rows', left: 'toggle.bottom', op: '<=', right: 'first.top' }],
                }],
            },
        },
    },
    a11y: { scenarios: ['map-directory'] },
    isolation: { scenario: 'map-directory', targets: [toggle, first].map(selector => ({ selector, tolerancePx: 1 })) },
    keyboard: [{
        scenario: 'map-directory', initialFocus: toggle,
        steps: [{ key: 'Tab', expectFocus: first }, { key: 'Enter', expectFocus: first }],
    }],
    visual: { scenarios: ['map-directory'] },
};

narrowRtl(map, root, first);

export default map;
