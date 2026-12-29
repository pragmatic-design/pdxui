import type { ComponentManifest } from './_types';
import { narrowRtl } from './_narrow-rtl.ts';

const root = 'section:not([hidden]) pdx-video-player';
const play = root + ' [data-part=playButton]';
const mute = root + ' [data-part=mute]';
const speed = root + ' [data-part=speed]';

export const videoPlayer: ComponentManifest = {
    name: 'video-player', tag: 'pdx-video-player', tier: '6', status: 'wip',
    imports: ['@pdxui/ui/video-player'],
    scenarios: [{
        id: 'video-player-idle', title: 'Video awaiting activation',
        html: '<pdx-video-player label="Orbits"></pdx-video-player>',
        setup: `document.querySelector('pdx-video-player').cues = [{ start: 0, end: 2, text: 'Two moons' }];`,
    }],
    contracts: { scenarios: {
        'video-player-idle': {
            states: [{
                selector: mute, description: 'hover highlights the mute command',
                trigger: 'hover', changes: { mustDiffer: ['backgroundColor'] },
            }],
            standalone: [play, mute, speed].map(selector => ({
                selector, description: 'the command has a touch target',
                width: { op: '>=', value: 32 }, height: { op: '>=', value: 32 },
            })),
        },
    } },
    a11y: { scenarios: ['video-player-idle'] },
    isolation: { scenario: 'video-player-idle', targets: [play, mute, speed].map(selector => ({ selector, tolerancePx: 1 })) },
    keyboard: [{
        scenario: 'video-player-idle', initialFocus: play,
        steps: [{ key: 'Tab', expectFocus: mute }, { key: 'Enter', expectFocus: mute }, { key: 'Shift+Tab', expectFocus: play }],
    }],
    visual: { scenarios: ['video-player-idle'] },
};

narrowRtl(videoPlayer, root, speed);

export default videoPlayer;
