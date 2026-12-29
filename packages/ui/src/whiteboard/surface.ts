import { createWhiteboard, type Whiteboard } from '../diagram/board';
import { attachWhiteboard, type WhiteboardOptions, type WhiteboardSurface } from '../diagram/board-surface';
import { whiteboardMap } from '../diagram/minimap';
import { whiteboardPen } from '../diagram/pen';
import { diagramClipboard, diagramConnect, diagramResize, diagramTouch } from '../diagram/editor';
import { caption } from '../diagram/component';

export { createWhiteboard };

export function mount(host: HTMLElement, board: Whiteboard, options: WhiteboardOptions,
    pen: () => boolean, map: HTMLElement | null) {
    const tools = options.tools ?? [
        diagramTouch(), diagramClipboard(), diagramResize(),
        diagramConnect({ role: (node, port) => node.shape === 'frame' || node.data?.board === 'ink'
            ? false : port.id === 'in' ? 'input' : 'output' }),
    ];
    const view = attachWhiteboard(host, board, {
        ...options, tools: [
            ...tools, whiteboardPen(board, pen, caption('stroke')),
            ...map ? [whiteboardMap(map, caption('map'))] : [],
        ],
    });
    return Object.assign(view, { addNote: () => placeNote(board, view) });
}

// Try the centre first. Along each axis the occupied spans form forbidden intervals
// for the new note's centre. Only the interval containing zero needs to be escaped.
function placeNote(board: Whiteboard, view: WhiteboardSurface) {
    // Default note dimensions are 176 by 120. Keep a 16-unit gap around each note.
    const { x, y } = view.center();
    const scale = view.svg.getCTM()?.a || 1;
    const w = view.svg.clientWidth / scale;
    const h = view.svg.clientHeight / scale;
    const nodes = board.document().nodes;
    function gap(horizontal: boolean) {
        const spans: [number, number][] = [];
        for (const n of nodes) {
            const left = n.x - x - 104;
            const right = n.x + n.width - x + 104;
            const top = n.y - y - 76;
            const bottom = n.y + n.height - y + 76;
            if (horizontal ? top < 0 && bottom > 0 : left < 0 && right > 0) {
                spans.push(horizontal ? [left, right] : [top, bottom]);
            }
        }
        let start = -Infinity, end = -Infinity;
        for (const [a, b] of spans.sort((p, q) => p[0] - q[0])) {
            if (a >= 0 && a >= end) break;
            if (a >= end) start = a;
            end = Math.max(end, b);
        }
        return end > 0 ? (end <= -start ? end : start) : 0;
    }
    const horizontal = gap(true);
    const vertical = horizontal ? gap(false) : 0;
    const across = Math.abs(horizontal) / w <= Math.abs(vertical) / h;
    const dx = across ? horizontal : 0, dy = across ? 0 : vertical;
    const id = board.addItem({ kind: 'note', label: caption('note'), x: x + dx - 88, y: y + dy - 60 });
    // The newly added group is drawn on the next flush. Reframe from the known
    // coordinates instead of searching for a node that is not in the scene yet.
    const fit = Math.min(1, w / 208, h / 152);
    if (fit > 0) {
        if (fit < 1) view.zoom(fit);
        // Keep as much of the previous context on screen as possible.
        const shift = (delta: number, room: number) => Math.sign(delta) * Math.max(0, Math.abs(delta) - room);
        const left = shift(dx, w / fit / 2 - 104);
        const top = shift(dy, h / fit / 2 - 76);
        if (left || top) view.pan(left, top);
    }
    return id;
}
