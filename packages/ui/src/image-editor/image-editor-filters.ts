// The filter presets of pdx-image-editor (#1852): twelve neutral looks, as data.
//
// Each is a 4×5 colour matrix (the layout is in `image-editor-pixels.ts`), applied before the
// adjustments. The names are generic and none is copied from another product. An app adds its own
// with `[...imageFilterPresets, mine]`. Each `label` is a component string key of `image-editor`,
// which the component translates.

import type { ImageFilterPreset } from './image-editor-edits';

/** Rec. 709 luminance, the same in every grey preset. */
const L = [0.2126, 0.7152, 0.0722];

const grey = (gain = 1, offset = 0) => [
    L[0] * gain, L[1] * gain, L[2] * gain, 0, offset,
    L[0] * gain, L[1] * gain, L[2] * gain, 0, offset,
    L[0] * gain, L[1] * gain, L[2] * gain, 0, offset,
    0, 0, 0, 1, 0,
];

/** Saturation by `s` about luminance: 1 is no change, 0 is grey. */
const saturate = (s: number) => {
    const [r, g, b] = L.map(l => l * (1 - s));
    return [
        r + s, g, b, 0, 0,
        r, g + s, b, 0, 0,
        r, g, b + s, 0, 0,
        0, 0, 0, 1, 0,
    ];
};

export const imageFilterPresets: readonly ImageFilterPreset[] = Object.freeze([
    { id: 'mono', label: 'filterMono', matrix: grey() },
    // Grey with the contrast pushed: darker shadows, brighter highlights.
    { id: 'noir', label: 'filterNoir', matrix: grey(1.4, -51) },
    { id: 'sepia', label: 'filterSepia', matrix: [
        0.393, 0.769, 0.189, 0, 0,
        0.349, 0.686, 0.168, 0, 0,
        0.272, 0.534, 0.131, 0, 0,
        0, 0, 0, 1, 0,
    ] },
    { id: 'warm', label: 'filterWarm', matrix: [
        1.1, 0, 0, 0, 8,
        0, 1.02, 0, 0, 0,
        0, 0, 0.88, 0, -4,
        0, 0, 0, 1, 0,
    ] },
    { id: 'cool', label: 'filterCool', matrix: [
        0.9, 0, 0, 0, -4,
        0, 1.0, 0, 0, 0,
        0, 0, 1.12, 0, 8,
        0, 0, 0, 1, 0,
    ] },
    // Lifted blacks, softened whites.
    { id: 'faded', label: 'filterFaded', matrix: [
        0.8, 0.05, 0.05, 0, 30,
        0.05, 0.8, 0.05, 0, 30,
        0.05, 0.05, 0.8, 0, 30,
        0, 0, 0, 1, 0,
    ] },
    // Saturation ×1.5 about luminance.
    { id: 'vivid', label: 'filterVivid', matrix: saturate(1.5) },
    { id: 'pastel', label: 'filterPastel', matrix: [
        0.75, 0.1, 0.1, 0, 25,
        0.1, 0.75, 0.1, 0, 25,
        0.1, 0.1, 0.75, 0, 25,
        0, 0, 0, 1, 0,
    ] },
    { id: 'matte', label: 'filterMatte', matrix: [
        0.85, 0, 0, 0, 20,
        0, 0.85, 0, 0, 20,
        0, 0, 0.85, 0, 22,
        0, 0, 0, 1, 0,
    ] },
    { id: 'vintage', label: 'filterVintage', matrix: [
        0.6, 0.3, 0.1, 0, 20,
        0.2, 0.7, 0.1, 0, 10,
        0.2, 0.2, 0.5, 0, 5,
        0, 0, 0, 1, 0,
    ] },
    { id: 'bright', label: 'filterBright', matrix: [
        1.15, 0, 0, 0, 15,
        0, 1.15, 0, 0, 15,
        0, 0, 1.15, 0, 15,
        0, 0, 0, 1, 0,
    ] },
    { id: 'invert', label: 'filterInvert', matrix: [
        -1, 0, 0, 0, 255,
        0, -1, 0, 0, 255,
        0, 0, -1, 0, 255,
        0, 0, 0, 1, 0,
    ] },
].map(p => Object.freeze(p)));
