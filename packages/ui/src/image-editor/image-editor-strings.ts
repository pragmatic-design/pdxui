// pdx-image-editor's English defaults (#1713), registered when the editor is imported. They stay with
// the component, not in shared/i18n.ts's table, so an app that renders no image editor does not load
// them before its first paint. `label` names the image when the editor's `label` is not set. The tool
// names are the toolbar's buttons and the steps the history announces; `undone` and `redone` wrap a
// step's name. `cropSize` is what the crop box says of itself, in the image's pixels. The `filter…`
// keys are the labels of the built-in presets (image-editor-filters.ts); an app's preset brings its own.
// `saved`, `savedAs` and `saveFailed` say a save through a file provider (image-editor-save.ts).
import { registerComponentStrings } from '@pdxui/core';

registerComponentStrings('image-editor', {
    label: 'Image', toolbar: 'Image tools', error: 'The image could not be opened.',
    saved: 'Saved', savedAs: 'Saved as {name}', saveFailed: 'The image could not be saved.',
    crop: 'Crop', rotate: 'Rotate', flip: 'Flip', resize: 'Resize',
    undo: 'Undo', redo: 'Redo', reset: 'Reset', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit to view',
    undone: 'Undone: {step}', redone: 'Redone: {step}',
    aspect: 'Aspect ratio', free: 'Free', original: 'Original', done: 'Done', cancel: 'Cancel',
    cropArea: 'crop area', cropSize: '{width} by {height} pixels, from {x}, {y}',
    cropInstructions: 'Arrow keys move the crop area; with Shift, further. Alt with the arrow keys resizes it. Enter applies the crop, Escape puts it back.',
    rotateLeft: 'Rotate left', rotateRight: 'Rotate right', straighten: 'Straighten',
    flipHorizontal: 'Flip horizontally', flipVertical: 'Flip vertically',
    width: 'Width', height: 'Height', keepRatio: 'Keep the ratio',
    adjust: 'Adjust', filter: 'Filter', filters: 'Filters', none: 'None',
    brightness: 'Brightness', contrast: 'Contrast', saturation: 'Saturation', exposure: 'Exposure',
    temperature: 'Temperature', hue: 'Hue', gamma: 'Gamma', sharpen: 'Sharpen', blur: 'Blur', vignette: 'Vignette',
    resetAdjustment: 'Reset {name}', resetAdjustments: 'Reset adjustments',
    filterMono: 'Mono', filterNoir: 'Noir', filterSepia: 'Sepia', filterWarm: 'Warm', filterCool: 'Cool',
    filterFaded: 'Faded', filterVivid: 'Vivid', filterPastel: 'Pastel', filterMatte: 'Matte',
    filterVintage: 'Vintage', filterBright: 'Bright', filterInvert: 'Invert',
    layers: 'Layers', hidden: 'Hidden', locked: 'Locked', fontFamily: 'Typeface',
    annotate: 'Annotate', annotation: 'annotation',
    annotationInstructions: 'Arrow keys move the annotation; with Shift, further. Alt with the arrow keys resizes it. The square bracket keys turn it; with Shift, by 15 degrees. Enter edits a text, Delete removes the annotation, Escape clears the selection.',
    select: 'Select', rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line', arrow: 'Arrow', pen: 'Pen', text: 'Text', picture: 'Image',
    add: 'Add {kind}', addImage: 'Add image', addSticker: 'Add {name}', annotationText: 'Annotation text',
    stroke: 'Colour', strokeWidth: 'Stroke width', fill: 'Fill', fontSize: 'Font size', bold: 'Bold', opacity: 'Opacity', angle: 'Angle',
    duplicate: 'Duplicate', bringForward: 'Bring forward', sendBackward: 'Send backward', deleteAnnotation: 'Delete annotation',
    addAnnotation: 'Add annotation', moveAnnotation: 'Move annotation', resizeAnnotation: 'Resize annotation',
    turnAnnotation: 'Turn annotation', editAnnotation: 'Edit annotation',
    redact: 'Redact', redaction: 'redaction',
    redactionInstructions: 'Arrow keys move the region; with Shift, further. Alt with the arrow keys resizes it. Delete removes it, Escape clears the selection.',
    pixelate: 'Pixelate', filledRegion: 'Filled region', pixelatedRegion: 'Pixelated region',
    addRedaction: 'Add redaction', moveRedaction: 'Move redaction', resizeRedaction: 'Resize redaction',
    deleteRedaction: 'Delete redaction', redactMode: 'Change redaction',
});
