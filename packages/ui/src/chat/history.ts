/** Keep the end in view until the reader scrolls up. A prepended page instead
 * restores the same visible message, including its partially clipped first line. */
export function followHistory(port: HTMLElement, changed: (following: boolean) => void) {
    let following = true;
    let frame = 0;
    let width = 0, height = 0;
    let anchor: { id: string; top: number; index: number } | undefined;

    function position() {
        const top = port.getBoundingClientRect().top;
        for (const row of port.querySelectorAll<HTMLElement>('[data-message]')) {
            const rect = row.getBoundingClientRect();
            if (rect.bottom > top) {
                return { id: row.dataset.message!, index: Number(row.dataset.virtualIndex), top: Math.round(rect.top - top) };
            }
        }
        return undefined;
    }

    function scroll(event: Event) {
        if (event.target !== port) return;
        // A resize or the first measured window can adjust both the scroll
        // range and scrollTop. Check the range before the virtualizer reacts
        // to an intentional scroll and measures a different set of rows.
        if (following && (port.clientWidth !== width || port.scrollHeight !== height)) { update(); return; }
        const atEnd = port.scrollHeight - port.clientHeight - port.scrollTop < 3;
        if (atEnd !== following) changed(following = atEnd);
    }

    function remember() {
        anchor = following ? undefined : position();
    }

    function update() {
        if (frame || !following) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            width = port.clientWidth;
            height = port.scrollHeight;
            if (following) port.scrollTop = height;
        });
    }

    function latest() {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (!following) changed(following = true);
        anchor = undefined;
        update();
    }

    const layout = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    layout?.observe(port);
    const changes = new MutationObserver(update);
    changes.observe(port, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style'] });
    port.addEventListener('scroll', scroll, true);
    // Read the anchor after the virtualizer has populated the new window.
    port.addEventListener('scroll', remember);
    update();

    return {
        latest,
        prepend(rows: readonly { id: string | number }[], estimate: number) {
            if (following || !anchor) return;
            const saved = anchor;
            const index = rows.findIndex(row => String(row.id) === saved.id);
            if (index <= saved.index) return;
            if (frame) cancelAnimationFrame(frame);
            port.scrollTop += (index - saved.index) * estimate;
            // The first jump mounts a new window. Re-measuring the rows just above
            // that window may compensate scrollTop again on the next scroll event.
            let passes = 0;
            const restore = () => {
                frame = 0;
                const row = port.querySelector<HTMLElement>('[data-virtual-index="' + index + '"]');
                if (row?.dataset.message !== saved.id || following) return;
                const offset = Math.round(row.getBoundingClientRect().top - port.getBoundingClientRect().top);
                if (offset === saved.top) return;
                port.scrollTop += offset - saved.top;
                if (++passes < 3) frame = requestAnimationFrame(restore);
            };
            frame = requestAnimationFrame(restore);
        },
        dispose() {
            if (frame) cancelAnimationFrame(frame);
            layout?.disconnect();
            changes.disconnect();
            port.removeEventListener('scroll', scroll, true);
            port.removeEventListener('scroll', remember);
        },
    };
}
