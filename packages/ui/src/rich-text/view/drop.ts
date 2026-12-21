// ── Drop ──────────────────────────────────────────────────────────
// Where a drop lands on the editing area (#1853): the DOM caret under a point of the viewport, and the
// line that shows it while something is dragged over the text. What the drop does is the paste's
// (`paste.ts`, `handleDrop`).

/** A DOM caret: a node and an offset in it. */
export interface CaretPoint {
  node: Node;
  offset: number;
}

/**
 * The DOM caret under a viewport point: the standard `caretPositionFromPoint` where the browser has
 * it, WebKit's `caretRangeFromPoint` otherwise; null over nothing that holds a caret.
 */
export function caretAtPoint(x: number, y: number): CaretPoint | null {
  if (typeof document.caretPositionFromPoint === 'function') {
    const position = document.caretPositionFromPoint(x, y);
    return position ? { node: position.offsetNode, offset: position.offset } : null;
  }
  const range = typeof document.caretRangeFromPoint === 'function' ? document.caretRangeFromPoint(x, y) : null;
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

/**
 * The line at the drop point, `.pdx-rt-drop-caret`, drawn by `rich-text.css`: a caret of the text's
 * height where the drop would land. Fixed to the viewport, as the editor's popovers are, and placed
 * from the caret's own box, so it follows the text however the page scrolls. Hidden from assistive
 * technology: it shows where the pointer already is.
 */
export class DropCaret {
  private line: HTMLElement | null = null;

  /** `host` holds the line: the frame around the editing area, so it takes the editor's theme. */
  constructor(private readonly host: HTMLElement) {}

  show(point: CaretPoint): void {
    const box = caretBox(point);
    if (!box) {
      this.hide();
      return;
    }
    const line = this.line ?? this.create();
    line.style.left = `${box.left}px`;
    line.style.top = `${box.top}px`;
    line.style.height = `${box.height}px`;
    line.hidden = false;
  }

  hide(): void {
    if (this.line) this.line.hidden = true;
  }

  destroy(): void {
    this.line?.remove();
    this.line = null;
  }

  private create(): HTMLElement {
    const line = document.createElement('div');
    line.className = 'pdx-rt-drop-caret';
    line.setAttribute('aria-hidden', 'true');
    this.host.appendChild(line);
    this.line = line;
    return line;
  }
}

/**
 * The box of a collapsed caret: the range's own rect where the text has a line there, the box of the
 * element holding it otherwise (an empty paragraph has no line box for a range to measure).
 */
function caretBox(point: CaretPoint): { left: number; top: number; height: number } | null {
  const range = document.createRange();
  range.setStart(point.node, point.offset);
  range.collapse(true);
  const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
  if (rect && rect.height > 0) return { left: rect.left, top: rect.top, height: rect.height };
  const element = point.node instanceof Element ? point.node : point.node.parentElement;
  const holder = element?.getBoundingClientRect();
  return holder && holder.height > 0 ? { left: holder.left, top: holder.top, height: holder.height } : null;
}
