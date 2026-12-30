/** Only move the index, never the reader or keyboard focus. */
export function followOutline(event: Event) {
    const spy = event.currentTarget as HTMLElement;
    const rail = spy.parentElement;
    const active = spy.querySelector('a[aria-current="location"]');
    if (!rail || !active || rail.scrollHeight <= rail.clientHeight) return;
    const box = rail.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.top < box.top) rail.scrollTop += item.top - box.top;
    else if (item.bottom > box.bottom) rail.scrollTop += item.bottom - box.bottom;
}
