import type { ComponentManifest } from './_types';

/**
 * Replay a component's own geometry and keyboard sequence in Arabic, with
 * 360 CSS pixels left for the component after the harness padding. Every
 * scenario lives on the same tier page, so setup must target the visible copy.
 */
export function narrowRtl(manifest: ComponentManifest, subject: string, text?: string, mirrorArrows = false): void {
    const sample = manifest.scenarios[0];
    const original = manifest.contracts?.scenarios[sample.id];
    if (!original || !manifest.contracts || !manifest.a11y) throw new Error('Missing base scenario for ' + manifest.name);
    const id = sample.id + '-rtl';
    manifest.scenarios.push({
        ...sample, id, title: sample.title + ' (Arabic, narrow)', viewport: 480,
        rtl: { locale: 'ar' },
        setup: sample.setup?.replaceAll("document.querySelector('", "document.querySelector('section:not([hidden]) "),
    });
    if (text) original.standalone?.push({
        selector: text, description: 'normal text meets AA on the composited theme surface',
        contrast: { op: '>=', value: 4.5 },
    });
    // Require the same keyboard indication in every theme. The two static
    // SVG encoders deliberately have no tab stop.
    const keys = manifest.keyboard;
    const sequences = keys ? Array.isArray(keys) ? keys : [keys] : [];
    const first = sequences[0];
    const focus = first?.initialFocus ?? first?.steps?.find(step => step.key === 'Tab')?.expectFocus;
    if (focus) {
        original.states ??= [];
        original.states.unshift({
            selector: focus, description: manifest.name + ' indicates keyboard focus on its first control',
            trigger: 'focus', keyboardFocus: true, changes: {},
        });
    }
    manifest.contracts.scenarios[id] = {
        ...original,
        standalone: [
            ...(original.standalone ?? []),
            {
                // The subject is the component's root or its widest part. A block root is held to
                // the column by its container, so its width alone cannot show an overflow; what
                // its content pushes past the box can.
                selector: subject, description: 'the component fits the narrow column',
                width: { op: '<=', value: 360, tolerance: 1 },
                contentOverflowX: { op: '==', value: 0, tolerance: 1 },
            },
        ],
    };
    manifest.a11y.scenarios.push(id);
    if (keys) {
        manifest.keyboard = [...sequences, ...sequences.map(sequence => ({
            ...sequence, scenario: id,
            steps: mirrorArrows ? sequence.steps?.map(step => ({
                ...step,
                key: step.key === 'ArrowLeft' ? 'ArrowRight' : step.key === 'ArrowRight' ? 'ArrowLeft' : step.key,
            })) : sequence.steps,
        }))];
    }
}
