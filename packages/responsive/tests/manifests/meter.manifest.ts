/**
 * MANIFEST — pdx-meter (#1679)
 *
 * Derived from:
 *  - source: packages/ui/src/meter/pdx-meter.pdx
 *      <pdx-meter value min max low high optimum label value-text show-value segments size>
 *        <div class="pdx-meter" data-part="root">
 *          <div class="pdx-meter-header"> label · value </div>
 *          <div class="pdx-meter-track" data-part="track" role="meter">
 *            <div class="pdx-meter-fill" data-part="fill" data-region/>   ← or one segment per part
 *          <ul data-part="legend"/>                                       ← with segments
 *  - CSS: packages/design/src/components/meter.css
 *
 * A meter is not interactive: no keyboard dimension. The tracks are 400px wide, so the fill's width is
 * value / range × 400 and can be asserted to the pixel.
 */
import type { ComponentManifest } from './_types';

const S = 'section:not([hidden])';

export const meter: ComponentManifest = {
    name: 'meter',
    tag: 'pdx-meter',
    tier: '1A',
    status: 'wip',
    imports: ['@pdxui/ui/meter'],

    scenarios: [
        {
            id: 'meter-regions',
            title: 'Meter — a level, and how it reads',
            html: `
                <div style="padding: 16px;"><div style="width: 400px; display: flex; flex-direction: column; gap: 16px;">
                    <pdx-meter data-test="plain" label="Disk used" value="25" show-value></pdx-meter>
                    <pdx-meter data-test="range" label="Seats" value="30" min="10" max="50" show-value></pdx-meter>
                    <pdx-meter data-test="poor" label="Battery" value="10" low="30" high="70" optimum="90"></pdx-meter>
                    <pdx-meter data-test="fair" label="Battery" value="50" low="30" high="70" optimum="90"></pdx-meter>
                    <pdx-meter data-test="good" label="Battery" value="85" low="30" high="70" optimum="90"></pdx-meter>
                    <pdx-meter data-test="sm" label="Small" value="50" size="sm"></pdx-meter>
                    <pdx-meter data-test="lg" label="Large" value="50" size="lg"></pdx-meter>
                </div></div>`,
        },
        {
            id: 'meter-segments',
            title: 'Meter — parts of one whole',
            html: `
                <div style="padding: 16px;"><div style="width: 400px;">
                    <pdx-meter data-test="group" label="Storage" max="100"></pdx-meter>
                </div></div>`,
            setup: `document.querySelector('section:not([hidden]) [data-test="group"]').segments = [
                { value: 30, label: 'Apps' }, { value: 20, label: 'Photos' }, { value: 10, label: 'Mail' },
            ];`,
        },
    ],

    contracts: {
        scenarios: {
            'meter-regions': {
                standalone: [
                    {
                        selector: `${S} [data-test="plain"] [data-part="track"]`,
                        description: 'the track spans the meter: 400px',
                        width: { op: '==', value: 400, tolerance: 1 },
                    },
                    {
                        selector: `${S} [data-test="plain"] [data-part="fill"]`,
                        description: 'value 25 of 100 fills a quarter of the track: 100px',
                        width: { op: '==', value: 100, tolerance: 1 },
                        backgroundVar: '--pdx-color-primary',
                    },
                    {
                        selector: `${S} [data-test="range"] [data-part="fill"]`,
                        description: 'value 30 between 10 and 50 fills half the track: 200px',
                        width: { op: '==', value: 200, tolerance: 1 },
                    },
                    {
                        selector: `${S} [data-test="poor"] [data-part="fill"]`,
                        description: 'under low, with the optimum high: the danger fill',
                        backgroundVar: '--pdx-color-danger',
                    },
                    {
                        selector: `${S} [data-test="fair"] [data-part="fill"]`,
                        description: 'between low and high, the optimum high: the warning fill',
                        backgroundVar: '--pdx-color-warning',
                    },
                    {
                        selector: `${S} [data-test="good"] [data-part="fill"]`,
                        description: 'over high, where the optimum is: the success fill',
                        backgroundVar: '--pdx-color-success',
                    },
                ],
                composition: [
                    {
                        description: 'the sizes in order: sm < md < lg tracks',
                        parent: 'body',
                        children: {
                            sm: `${S} [data-test="sm"] [data-part="track"]`,
                            md: `${S} [data-test="plain"] [data-part="track"]`,
                            lg: `${S} [data-test="lg"] [data-part="track"]`,
                        },
                        relations: [
                            { description: 'sm < md', left: 'sm.height', op: '<', right: 'md.height' },
                            { description: 'md < lg', left: 'md.height', op: '<', right: 'lg.height' },
                        ],
                    },
                    {
                        description: 'the fill stays inside its track',
                        parent: `${S} [data-test="good"] [data-part="track"]`,
                        children: { fill: `${S} [data-test="good"] [data-part="fill"]` },
                        relations: [
                            { description: 'fill inside (right)', left: 'fill.right', op: '<=', right: 'parent.right', tolerance: 1 },
                        ],
                    },
                ],
            },
            'meter-segments': {
                composition: [
                    {
                        description: 'the parts sit side by side, each as wide as its share of 400px',
                        parent: `${S} [data-test="group"] [data-part="track"]`,
                        children: {
                            a: `${S} [data-test="group"] [data-part="segment"]:nth-child(1)`,
                            b: `${S} [data-test="group"] [data-part="segment"]:nth-child(2)`,
                            c: `${S} [data-test="group"] [data-part="segment"]:nth-child(3)`,
                        },
                        relations: [
                            { description: 'Apps starts the track', left: 'a.left', op: '==', right: 'parent.left', tolerance: 1 },
                            { description: 'Photos follows Apps', left: 'b.left', op: '==', right: 'a.right', tolerance: 1 },
                            { description: 'Mail follows Photos', left: 'c.left', op: '==', right: 'b.right', tolerance: 1 },
                        ],
                    },
                ],
                standalone: [
                    {
                        selector: `${S} [data-test="group"] [data-part="segment"]:nth-child(1)`,
                        description: 'Apps, 30 of 100: 120px',
                        width: { op: '==', value: 120, tolerance: 1 },
                    },
                    {
                        selector: `${S} [data-test="group"] [data-part="segment"]:nth-child(3)`,
                        description: 'Mail, 10 of 100: 40px',
                        width: { op: '==', value: 40, tolerance: 1 },
                    },
                ],
            },
        },
    },

    a11y: {
        scenarios: ['meter-regions', 'meter-segments'],
    },

    isolation: {
        scenario: 'meter-regions',
        targets: [{ selector: `${S} [data-test="plain"]`, tolerancePx: 10 }],
    },

    visual: {
        scenarios: ['meter-regions', 'meter-segments'],
    },
};

export default meter;
