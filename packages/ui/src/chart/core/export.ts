// Chart export — PNG download and SVG string generation.

import { saveBlob } from '@pdxui/core';
import type { CanvasRenderer } from './renderer';

function opaqueCanvas({ canvas }: Pick<CanvasRenderer, 'canvas'>): HTMLCanvasElement {
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = canvas.width;
    tmpCanvas.height = canvas.height;
    const tmpCtx = tmpCanvas.getContext('2d')!;
    tmpCtx.fillStyle = '#ffffff';
    tmpCtx.fillRect(0, 0, tmpCanvas.width, tmpCanvas.height);
    tmpCtx.drawImage(canvas, 0, 0);
    return tmpCanvas;
}

/** Download the chart canvas as PNG. */
export function exportPng(renderer: CanvasRenderer, filename = 'chart.png'): void {
    const tmpCanvas = opaqueCanvas(renderer);
    // The anchor/object-URL dance lives in core: a second copy of it is how `revokeObjectURL`
    // gets dropped.
    tmpCanvas.toBlob((blob) => {
        if (blob) saveBlob(blob, filename);
    }, 'image/png');
}

/** Get chart as PNG data URL. */
export function toPngDataUrl(renderer: CanvasRenderer): string {
    return opaqueCanvas(renderer).toDataURL('image/png');
}

/** Start the write in the user gesture. Cancellation can still withhold the pending PNG. */
export async function copyToClipboard(renderer: Pick<CanvasRenderer, 'canvas'>, signal?: AbortSignal): Promise<boolean> {
    const type = 'image/png';
    try {
        if (signal?.aborted || !navigator.clipboard?.write || ClipboardItem.supports?.(type) === false) return false;
        const canvas = opaqueCanvas(renderer);
        const png = new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => {
                if (signal?.aborted) reject(signal.reason);
                else if (blob) resolve(blob);
                else reject(new Error('PNG encoding failed'));
            }, type);
        });
        // The clipboard can reject the write without ever reading the item's promise.
        // Observe encoding errors even when the item constructor throws synchronously.
        const encoded = png.then(() => true, () => false);
        await navigator.clipboard.write([new ClipboardItem({ [type]: png })]);
        return encoded;
    } catch {
        return false;
    }
}
