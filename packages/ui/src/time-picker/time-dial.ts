import { uiString } from '../shared/i18n';
import '@pdxui/design/components/time-dial.css';

export interface DialOptions {
    value: number;
    twelve: boolean;
    seconds: boolean;
    step: number;
    min: number | null;
    max: number | null;
    finish: (value?: number) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');
const label = (key: string) => uiString('time-picker', key);

/** The draft belongs to this opening only. Discarding the popup cannot submit the form. */
export function analogDial(popup: HTMLElement, options: DialOptions): () => void {
    const arrows = Array.from(popup.children);
    const back = document.activeElement;
    popup.removeAttribute('aria-hidden');
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', label('choose'));
    const { value, twelve, seconds } = options;
    function finish(next?: number) {
        options.finish(next);
        if (back instanceof HTMLElement) back.focus({ preventScroll: true });
    }
    const units = [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60];
    const step = Math.max(1, Math.min(59, Math.round(options.step) || 1));
    const names = ['hour', 'minute', 'second'].slice(0, seconds ? 3 : 2);
    let phase = 0;
    const panel = document.createElement('div');
    panel.className = 'pdx-time-dial';
    function row(name: string) {
        const el = document.createElement('div');
        el.className = 'pdx-dial-' + name;
        panel.append(el);
        return el;
    }
    function button(parent: HTMLElement, text: string, click: (event: MouseEvent) => void) {
        const el = document.createElement('button');
        el.type = 'button';
        el.textContent = text;
        el.onclick = click;
        parent.append(el);
        return el;
    }
    const caption = row('caption');
    const previous = button(caption, label('back'), () => select(phase - 1));
    const title = document.createElement('span');
    title.textContent = label('choose');
    caption.append(title);
    panel.onkeydown = e => {
        if (phase && e.key === 'Backspace') {
            e.preventDefault();
            select(phase - 1);
        }
    };
    const header = row('readout');
    header.dir = 'ltr';
    const fields = names.map((name, i) => {
        if (i) {
            const separator = document.createElement('span');
            separator.textContent = ':';
            header.append(separator);
        }
        const field = button(header, '', () => select(i));
        const number = document.createElement('span');
        const unit = document.createElement('small');
        unit.textContent = label(name);
        field.append(number, unit);
        return { field, number, unit };
    });
    const periods = twelve ? ['AM', 'PM'].map((text, i) => button(header, text, () => {
        units[0] = units[0] % 12 + i * 12;
        paint();
    })) : [];
    const face = row('face');
    face.dir = 'ltr';
    face.setAttribute('role', 'group');
    const hand = document.createElement('span');
    const actions = row('actions');
    button(actions, label('cancel'), () => finish());
    const apply = button(actions, label('apply'), () => finish(total()));
    const total = () => units[0] * 3600 + units[1] * 60 + (seconds ? units[2] : 0);
    const hour = () => twelve ? units[0] % 12 || 12 : units[0];
    const current = () => phase ? units[phase] : hour();
    const marks = new Map<number, HTMLButtonElement>();
    function paint() {
        fields.forEach(({ field, number, unit }, i) => {
            const text = pad(i ? units[i] : hour());
            if (number.textContent !== text) {
                number.textContent = text;
                field.setAttribute('aria-label', unit.textContent + ' ' + text);
            }
            field.setAttribute('aria-pressed', String(i === phase));
        });
        periods.forEach((el, i) => el.setAttribute('aria-pressed', String(i === Math.floor(units[0] / 12))));
        const n = current();
        hand.style.height = phase || (n > 0 && n <= 12) ? '42%' : '27%';
        hand.style.transform = 'rotate(' + n * (phase ? 6 : 30) + 'deg)';
        const nearest = phase ? Math.round(n / 5) * 5 % 60 : n;
        for (const [v, el] of marks) {
            el.setAttribute('aria-pressed', String(v === n));
            el.tabIndex = v === nearest ? 0 : -1;
        }
        apply.disabled = total() < (options.min ?? 0) || total() > (options.max ?? 86399);
    }
    function choose(n: number) {
        units[phase] = phase ? Math.round(n / step) * step % 60
            : twelve ? n % 12 + (units[0] >= 12 ? 12 : 0) : n;
        paint();
    }
    function advance() {
        if (phase + 1 < names.length) select(phase + 1);
        else if (!apply.disabled) apply.focus({ preventScroll: true });
    }
    let handledPointer = false;
    function select(i: number) {
        phase = i;
        previous.hidden = !i;
        face.setAttribute('aria-label', label(names[i]));
        face.classList.toggle('pdx-dial-minute', i > 0);
        face.replaceChildren(hand);
        marks.clear();
        for (let j = 0; j < (phase || twelve ? 12 : 24); j++) {
            const n = phase ? j * 5 : j === 0 ? 12 : j === 12 ? 0 : j;
            const el = button(face, phase || !twelve ? pad(n) : String(n), event => {
                // A captured pointer may still deliver its compatibility click to
                // the old mark after pointerup has already changed the phase.
                // The last phase retains its marks. A click from that same
                // pointer must not snap a drag back to the printed number.
                if (marks.get(n) !== el || (handledPointer && event.detail > 0)) return;
                choose(n);
                advance();
            });
            const angle = j * Math.PI / 6;
            const radius = j < 12 ? 42 : 27;
            el.style.left = 50 + radius * Math.sin(angle) + '%';
            el.style.top = 50 - radius * Math.cos(angle) + '%';
            marks.set(n, el);
        }
        paint();
        focusMark();
    }
    function focusMark() {
        face.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus({ preventScroll: true });
    }
    face.onkeydown = e => {
        const delta = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 :
            e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
        if (!delta) {
            if ((e.key === 'Enter' || e.key === ' ') && e.target === marks.get(phase ? Math.round(current() / 5) * 5 % 60 : current())) {
                // Commit an exact arrow-key value even between the five-minute labels.
                e.preventDefault();
                advance();
            }
            return;
        }
        e.preventDefault();
        const count = phase ? 60 : twelve ? 12 : 24;
        units[phase] = (units[phase] + delta * (phase ? step : 1) + count) % count
            + (!phase && twelve && units[0] >= 12 ? 12 : 0);
        paint();
        focusMark();
    };
    // Capture on the face so changing rings or moving off a digit never loses the drag.
    let pointer: number | undefined;
    let original = 0;
    function move(e: PointerEvent) {
        const box = face.getBoundingClientRect();
        const x = e.clientX - box.left - box.width / 2;
        const y = e.clientY - box.top - box.height / 2;
        const radius = Math.hypot(x, y) / box.width;
        if (radius < .10) return false;
        const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
        const h = Math.round(turn * 12) % 12;
        choose(phase ? Math.round(turn * 60) : !twelve && radius < .345 ? (h ? h + 12 : 0) : h || 12);
        return true;
    }
    face.onpointerdown = e => {
        if (!e.isPrimary || e.button !== 0) return;
        handledPointer = false;
        original = units[phase];
        if (!move(e)) return;
        pointer = e.pointerId;
        face.setPointerCapture(pointer);
    };
    face.onpointermove = e => { if (pointer === e.pointerId) move(e); };
    face.onpointerup = e => {
        if (pointer !== e.pointerId) return;
        pointer = undefined;
        handledPointer = true;
        if (move(e)) advance();
        else { units[phase] = original; paint(); }
    };
    face.onlostpointercapture = e => {
        if (pointer !== e.pointerId) return;
        pointer = undefined;
        units[phase] = original;
        paint();
    };
    popup.replaceChildren(panel);
    select(0);
    return () => {
        popup.replaceChildren(...arrows);
        popup.removeAttribute('role');
        popup.removeAttribute('aria-label');
        popup.setAttribute('aria-hidden', 'true');
    };
}
