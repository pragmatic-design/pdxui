import { onPinch } from '@pdxui/core';
import { wheelZoom } from '../drawing/wheel';
import type { Point } from '../drawing/geometry';

export function navigation(host: HTMLElement, signal: AbortSignal, pan: (x: number, y: number) => void,
    zoom: (factor: number, anchor?: Point) => void, fit: () => void) {
    const listen = { signal };
    const position = (x: number, y: number) => {
        const rect = host.getBoundingClientRect();
        return { x: x - rect.left, y: y - rect.top };
    };
    const pointers = new Map<number, Point>();
    let scale = 1;
    const unbind = onPinch(host, e => {
        const factor = e.scale / scale;
        if (!(factor > 0) || !Number.isFinite(factor)) return;
        zoom(factor, position(e.center.x, e.center.y));
        scale = e.scale;
    });
    host.addEventListener('pointerdown', e => {
        if (e.button !== 0 || pointers.size >= 2 || (e.target as Element).closest('button')) return;
        host.focus({ preventScroll: true });
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (e.isTrusted) host.setPointerCapture(e.pointerId);
        host.setAttribute('data-dragging', '');
    }, listen);
    host.addEventListener('pointermove', e => {
        const point = pointers.get(e.pointerId);
        if (!point) return;
        pan((e.clientX - point.x) / pointers.size, (e.clientY - point.y) / pointers.size);
        point.x = e.clientX;
        point.y = e.clientY;
    }, listen);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        host.addEventListener(type, e => {
            scale = 1;
            pointers.delete(e.pointerId);
            if (!pointers.size) host.removeAttribute('data-dragging');
        }, listen);
    }
    wheelZoom(host, signal, (factor, e) => zoom(factor, position(e.clientX, e.clientY)), () => pointers.size > 0);
    host.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key === '+' || e.key === '=') zoom(2);
        else if (e.key === '-') zoom(0.5);
        else if (e.key === 'Home') fit();
        else if (e.key === 'ArrowLeft') pan(64, 0);
        else if (e.key === 'ArrowRight') pan(-64, 0);
        else if (e.key === 'ArrowUp') pan(0, 64);
        else if (e.key === 'ArrowDown') pan(0, -64);
        else return;
        e.preventDefault();
    }, listen);
    return unbind;
}
