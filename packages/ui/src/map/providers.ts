import { effect } from '@pdxui/core';
import type { MapProvider } from './places';
import type { MapSize, MapView } from './mercator';

type Adapter = Exclude<MapProvider, string>;
type Base = Exclude<MapProvider, { connect: unknown }>;
type Position = { lat: number; lng: number };

export interface MapObject {
    id: string;
    label: string;
    points: readonly Position[];
    closed?: boolean;
}

/** One selected place per frame. The parent map owns consent and the keyboard directory. */
export function googleMapsEmbed(key: string): Adapter | null {
    if (!key.trim()) return null;
    return {
        name: 'Google Maps', attribution: 'Google Maps',
        connect(host) {
            const frame = host.ownerDocument.createElement('iframe');
            frame.referrerPolicy = 'strict-origin-when-cross-origin';
            frame.allowFullscreen = true;
            Object.assign(frame.style, { width: '100%', height: '100%', border: '0' });
            return {
                update(items, selected) {
                    const place = items.find(p => p.id === selected) ?? items[0];
                    if (!place) { frame.remove(); return; }
                    const query = new URLSearchParams({ key: key.trim(), q: place.lat + ',' + place.lng });
                    const url = 'https://www.google.com/maps/embed/v1/place?' + query;
                    frame.title = place.label;
                    if (frame.src !== url) frame.src = url;
                    if (!frame.parentNode) host.append(frame);
                },
                dispose() { frame.remove(); },
            };
        },
    };
}

/** Mount vector objects above visible XYZ tiles. Read signals in objects to change layers without resetting the camera. */
export function mapLayers(base: Base, objects: () => readonly MapObject[]): Adapter {
    const source = base === 'openstreetmap' ? { name: 'OpenStreetMap', attribution: '© OpenStreetMap contributors', href: 'https://www.openstreetmap.org/copyright' } : base;
    return {
        name: source.name, attribution: source.attribution, href: source.href,
        async connect(host, context) {
            const [{ attachTiles }, { project, screenPoint }] = await Promise.all([
                import('./tiles'), import('./mercator'),
            ]);
            context.signal.throwIfAborted();
            const ns = 'http://www.w3.org/2000/svg';
            const svg = host.ownerDocument.createElementNS(ns, 'svg');
            Object.assign(svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
            host.append(svg);
            let shapes: { path: SVGPathElement; points: ReturnType<typeof project>[]; close: boolean }[] = [];
            let camera: { view: MapView; size: MapSize } | undefined;
            function paint(view: MapView, size: MapSize) {
                camera = { view, size };
                for (const shape of shapes) {
                    const coords = shape.points.map(p => {
                        const { x, y } = screenPoint(p, view, size);
                        return Math.round(x) + ' ' + Math.round(y);
                    });
                    shape.path.setAttribute('d', 'M' + coords.join('L') + (shape.close ? 'Z' : ''));
                }
            }
            const tiles = attachTiles(host, base, context, paint);
            const stop = effect(() => {
                const next = objects();
                shapes = [];
                svg.replaceChildren();
                for (const item of next) {
                    if (item.points.length < (item.closed ? 3 : 2) ||
                        !item.points.every(p => Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180)) continue;
                    const path = svg.ownerDocument.createElementNS(ns, 'path');
                    path.dataset.object = item.id;
                    path.setAttribute('role', 'img');
                    path.setAttribute('aria-label', item.label);
                    path.setAttribute('stroke', 'var(--pdx-color-primary-ink, currentColor)');
                    path.setAttribute('stroke-width', '3');
                    path.setAttribute('fill', item.closed ? 'var(--pdx-color-primary-soft, currentColor)' : 'none');
                    path.setAttribute('fill-opacity', '0.5');
                    svg.append(path);
                    shapes.push({ path, points: item.points.map(project), close: !!item.closed });
                }
                if (camera) paint(camera.view, camera.size);
            });
            return { ...tiles, dispose() { stop(); tiles.dispose(); } };
        },
    };
}
