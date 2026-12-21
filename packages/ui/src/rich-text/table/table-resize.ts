// ── Column resize ─────────────────────────────────────────────────
// The handles between a table's columns (#1862). They show over the table the pointer is on, in a layer
// beside the editable content, never inside it: the view keeps the content's DOM one for one with the
// document. A drag moves the line between two columns, the one before growing as much as the one after
// shrinks; the table follows it as it goes, and the widths are set once, when the drag ends — one
// transaction, so one undo step.
//
// The handles are for the pointer. They are aria-hidden: a column's width is not something a screen
// reader user can see, and the keyboard keeps to the text.

/** The narrowest a column is dragged to, in pixels. */
const MIN_COLUMN = 32;

export class ColumnResizer {
  private readonly layer: HTMLElement;
  private table: HTMLElement | null = null;
  private dragging = false;
  private readonly offs: (() => void)[] = [];

  /**
   * Handles for the tables in `content`. `onResize` gets the dragged table's index among them, in
   * document order, and the new widths as shares of the table.
   */
  constructor(private readonly content: HTMLElement, private readonly onResize: (index: number, widths: number[]) => void) {
    this.layer = document.createElement('div');
    this.layer.className = 'pdx-rt-col-handles';
    this.layer.setAttribute('aria-hidden', 'true');
    const frame = content.parentElement;
    frame?.appendChild(this.layer);
    this.listen(content, 'pointermove', (e) => {
      if (this.dragging) return;
      const table = (e.target as Element | null)?.closest?.('.pdx-rt-table') as HTMLElement | null;
      if (table && content.contains(table)) this.show(table);
    });
    if (frame) this.listen(frame, 'pointerleave', () => { if (!this.dragging) this.hide(); });
  }

  private listen(target: EventTarget, type: string, fn: (e: PointerEvent) => void): void {
    target.addEventListener(type, fn as EventListener);
    this.offs.push(() => target.removeEventListener(type, fn as EventListener));
  }

  /** The width of each column, in pixels, as the browser laid them out. */
  private static tracks(table: HTMLElement): number[] {
    return getComputedStyle(table).gridTemplateColumns.split(' ').map((t) => parseFloat(t)).filter((n) => n > 0);
  }

  private show(table: HTMLElement): void {
    if (this.table === table && this.layer.childElementCount) return;
    this.table = table;
    this.layer.replaceChildren();
    const tracks = ColumnResizer.tracks(table);
    for (let k = 1; k < tracks.length; k++) {
      const handle = document.createElement('div');
      handle.className = 'pdx-rt-col-handle';
      handle.addEventListener('pointerdown', (e) => this.drag(e, handle, k));
      this.layer.appendChild(handle);
    }
    this.place(tracks);
  }

  private hide(): void {
    this.table = null;
    this.layer.replaceChildren();
  }

  /** Each handle centred on the line before its column, as tall as the table. */
  private place(tracks: number[]): void {
    const table = this.table;
    const frame = this.layer.parentElement;
    if (!table || !frame) return;
    const t = table.getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    let x = t.left - f.left + frame.scrollLeft + table.clientLeft;
    const top = t.top - f.top + frame.scrollTop;
    Array.from(this.layer.children).forEach((handle, i) => {
      x += tracks[i];
      const style = (handle as HTMLElement).style;
      // Where the line is: a measurement, set as it is measured.
      style.left = `${x}px`;
      style.top = `${top}px`;
      style.height = `${t.height}px`;
    });
  }

  private drag(e: PointerEvent, handle: HTMLElement, k: number): void {
    const table = this.table;
    if (!table || e.button !== 0) return;
    e.preventDefault();
    const start = e.clientX;
    const tracks = ColumnResizer.tracks(table);
    const pair = tracks[k - 1] + tracks[k];
    let current = tracks;
    const original = table.style.gridTemplateColumns;
    this.dragging = true;
    handle.setPointerCapture?.(e.pointerId);
    handle.classList.add('pdx-rt-col-handle-active');

    const move = (ev: PointerEvent): void => {
      const before = Math.max(MIN_COLUMN, Math.min(pair - MIN_COLUMN, tracks[k - 1] + ev.clientX - start));
      current = tracks.map((w, i) => (i === k - 1 ? before : i === k ? pair - before : w));
      table.style.gridTemplateColumns = current.map((w) => `minmax(0, ${w}fr)`).join(' ');
      this.place(current);
    };
    const end = (ev: PointerEvent): void => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      handle.classList.remove('pdx-rt-col-handle-active');
      this.dragging = false;
      const index = Array.from(this.content.querySelectorAll('.pdx-rt-table')).indexOf(table);
      this.hide();
      if (ev.type === 'pointerup' && current !== tracks && index >= 0) this.onResize(index, current);
      else table.style.gridTemplateColumns = original;
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  destroy(): void {
    for (const off of this.offs.splice(0)) off();
    this.layer.remove();
  }
}
