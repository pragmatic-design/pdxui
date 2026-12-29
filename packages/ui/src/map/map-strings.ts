import { registerComponentStrings } from '@pdxui/core';
import { uiString } from '../shared/i18n';

registerComponentStrings('map', {
    map: 'Map', places: 'Places', show: 'Show map', hide: 'Hide map',
    in: 'Zoom in', out: 'Zoom out', fit: 'Fit all',
    previous: 'Previous', next: 'Next', loading: 'Loading…', empty: 'No places found.',
    failed: 'Map unavailable. Use the list or try again.', data: 'Cannot load places.', retry: 'Retry',
});

export const text = (key: string) => uiString('map', key);
