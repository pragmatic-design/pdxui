import type { Point } from '../drawing/geometry';
import type { Whiteboard } from './board';
import type { DiagramNode } from './document';

const formats = {
    'image/png': '\x89PNG\r\n\x1a\n', 'image/jpeg': '\xff\xd8\xff', 'image/webp': 'RIFF',
    'application/pdf': '%PDF-', 'video/mp4': '', 'video/webm': '\x1a\x45\xdf\xa3',
    'audio/wav': 'RIFF', 'audio/ogg': 'OggS', 'audio/mpeg': '',
};

export interface BoardMediaPolicy {
    /** Restrict the built-in set further, e.g. ['image/png', 'application/pdf']. */
    accept?: readonly string[];
    /** Limit per file before base64 encoding. Defaults to 2 MiB. */
    maxBytes?: number;
}

function check(mime: string, size: number, policy: BoardMediaPolicy) {
    if (!Object.hasOwn(formats, mime) || (policy.accept && !policy.accept.includes(mime))) {
        throw new TypeError('board.attachment.unsupported');
    }
    const limit = policy.maxBytes ?? 2 * 1024 * 1024;
    if (!Number.isSafeInteger(limit) || limit < 1 || size < 1 || size > limit) throw new RangeError('board.attachment.size');
}

function signature(type: string, bytes: string) {
    if (type === 'image/webp' || type === 'audio/wav') {
        return bytes.startsWith('RIFF') && bytes.slice(8, 12) === (type === 'image/webp' ? 'WEBP' : 'WAVE');
    }
    if (type === 'video/mp4') return bytes.slice(4, 8) === 'ftyp';
    if (type === 'audio/mpeg') return bytes.startsWith('ID3') || (bytes.charCodeAt(0) === 255 && (bytes.charCodeAt(1) & 224) === 224);
    return bytes.startsWith(formats[type as keyof typeof formats]);
}

/** One selected file becomes one portable item and one undo entry. No remote URLs. */
export async function insertBoardFile(board: Whiteboard, file: File, at: Point, policy: BoardMediaPolicy = {}, signal?: AbortSignal) {
    const { type, size } = file;
    check(type, size, policy);
    signal?.throwIfAborted();
    const bytes = new Uint8Array(await file.arrayBuffer());
    signal?.throwIfAborted();
    check(type, bytes.length, policy);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    if (!signature(type, binary)) throw new TypeError('board.attachment.format');
    const src = 'data:' + type + ';base64,' + btoa(binary);
    const label = file.name.trim() || type;
    const id = type.startsWith('image/')
        ? board.addItem({ ...at, kind: 'image', src, label })
        : board.addNode({ ...at, label, width: 200, height: 72, data: { board: 'attachment', src } });
    board.select([id]);
    return id;
}

/** Decode the selection only. Reapply the current policy to restored or pasted data. */
export function boardFile(item: DiagramNode, policy: BoardMediaPolicy = {}): File | undefined {
    const data = item.data;
    if (data?.board !== 'attachment' && data?.board !== 'image') return;
    if (typeof data.src !== 'string') throw new TypeError('board.attachment.source');
    const header = /^data:([a-z]+\/[a-z0-9]+);base64,/.exec(data.src);
    if (!header) throw new TypeError('board.attachment.source');
    const type = header[1];
    const length = data.src.length - header[0].length;
    check(type, length * 3 / 4 - (data.src.endsWith('==') ? 2 : data.src.endsWith('=') ? 1 : 0), policy);
    const binary = atob(data.src.slice(header[0].length));
    check(type, binary.length, policy);
    if (!signature(type, binary)) throw new TypeError('board.attachment.format');
    return new File([Uint8Array.from(binary, c => c.charCodeAt(0))], item.label, { type });
}
