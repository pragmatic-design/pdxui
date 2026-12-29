import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('video-player', {
    label: 'Video', play: 'Play', pause: 'Pause', seek: 'Seek', volume: 'Volume',
    mute: 'Mute', unmute: 'Unmute', speed: 'Playback speed', expand: 'Full screen',
    captionsKey: 'CC', captions: 'Captions', transcript: 'Transcript', loading: 'Loading video…',
    source: 'Choose a supported video source.', decode: 'Cannot open this video. Check the file or retry.',
    timeline: 'Timeline unavailable. Use the seek bar to continue.',
    embedded: 'Playback was blocked. Press Play in the embedded player.',
    blocked: 'Playback was interrupted. Press Play to retry.', fullscreen: 'Full screen unavailable.',
    metadata: 'Wait for video metadata.', interval: 'Invalid video interval.',
    retry: 'Retry', finished: 'Playback finished.',
});
export const text = (key: string) => uiString('video-player', key);
