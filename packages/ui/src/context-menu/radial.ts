import '@pdxui/design/components/context-radial.css';

/**
 * Arrange a small set of plain commands around the invocation point. Return null
 * to let the regular menu position the same buttons, preserving their handlers.
 */
export function radialMenu(panel: HTMLElement, x: number, y: number): (() => void) | null {
    const buttons = Array.from(panel.children) as HTMLElement[];
    if (buttons.length < 3 || buttons.length > 6 || buttons.every(b => b.matches(':disabled')) ||
        buttons.some(b => b.getAttribute('role') !== 'menuitem' || b.querySelector('.pdx-menu-shortcut'))) return null;

    const rtl = panel.dir === 'rtl';
    panel.dataset.layout = 'radial';
    // Keep the first action at noon. Reflect the remaining positions for RTL.
    for (const [i, button] of buttons.entries()) {
        const angle = (rtl ? -1 : 1) * 2 * Math.PI * i / buttons.length;
        button.style.left = (50 + 31.25 * Math.sin(angle)) + '%';
        button.style.top = (50 - 31.25 * Math.cos(angle)) + '%';
    }
    function clear() {
        delete panel.dataset.layout;
        for (const button of buttons) {
            button.style.removeProperty('left');
            button.style.removeProperty('top');
        }
    }

    // One layout read phase, after all writes. Check actual text metrics rather
    // than a character limit. Zoom, custom fonts and translations all count.
    const { width, height } = panel.getBoundingClientRect();
    const half = width / 2;
    if (width !== height || half + 4 > Math.min(x, y, innerWidth - x, innerHeight - y)
        || buttons.some(b => b.clientHeight < 44 || b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight)) {
        clear();
        return null;
    }
    panel.style.left = (x - half) + 'px';
    panel.style.top = (y - half) + 'px';

    // Up, Down, Home, End and activation remain owned by the shared focus group.
    function horizontal(event: KeyboardEvent) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const index = buttons.indexOf(panel.ownerDocument.activeElement as HTMLElement);
        if (index < 0) return;
        event.preventDefault();
        const step = (event.key === 'ArrowRight') !== rtl ? 1 : -1;
        for (let i = 1; i < buttons.length; i++) {
            const next = buttons[(index + step * i + buttons.length) % buttons.length];
            if (!next.matches(':disabled')) {
                buttons[index].tabIndex = -1;
                next.tabIndex = 0;
                next.focus({ preventScroll: true });
                break;
            }
        }
    }
    panel.addEventListener('keydown', horizontal);
    return () => {
        panel.removeEventListener('keydown', horizontal);
        clear();
    };
}
