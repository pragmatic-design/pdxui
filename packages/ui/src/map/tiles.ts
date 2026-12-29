import { fitMap, mapTiles, panBy, pinGroups, project, screenPoint, zoomAt } from './mercator';
import type { MapContext, MapLayer, MapPoint, MapProvider } from './places';
import type { MapView, MapSize } from './mercator';
import type { Point } from '../drawing/geometry';
import { navigation } from './navigation';
import { text } from './map-strings';

type Tiles = Exclude<MapProvider, { connect: unknown }>;
type Pin = MapPoint & Point;

function release(image: HTMLImageElement) {
    image.onerror = null;
    image.removeAttribute('src');
    image.remove();
}

/** Keep only the tiles intersecting the current viewport. Reuse the browser's regular HTTP cache. */
function tileLayer(host: HTMLElement, provider: Tiles, context: MapContext) {
    const images = new Map<string, HTMLImageElement>();
    function source(z: number, x: number, y: number) {
        if (provider === 'openstreetmap') return 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png';
        const url = new URL(provider.tile(z, x, y), host.ownerDocument.baseURI);
        if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === host.ownerDocument.location.origin)) return url.href;
        throw new TypeError('map.tile');
    }
    function draw(tiles: ReturnType<typeof mapTiles>) {
        const used = new Set<string>();
        for (const tile of tiles) {
            let key = [tile.z, tile.x, tile.y].join('/');
            // At a world view the viewport can span more than one copy of the same tile.
            while (used.has(key)) key += '*';
            used.add(key);
            let image = images.get(key);
            if (!image) {
                image = host.ownerDocument.createElement('img');
                image.alt = '';
                image.decoding = 'async';
                image.draggable = false;
                const current = image;
                image.onerror = () => {
                    // A missing tile is local to this viewport. Keep usable tiles and markers.
                    current.dataset.missing = '';
                    current.style.visibility = 'hidden';
                    for (const tile of images.values()) if (!tile.hasAttribute('data-missing')) return;
                    context.fail(new Error('map.tile'));
                };
                image.src = source(tile.z, tile.x, tile.y);
                images.set(key, image);
                host.prepend(image);
            }
            const x = Math.round(tile.left), y = Math.round(tile.top);
            image.style.transform = 'translate(' + x + 'px,' + y + 'px)';
            image.style.width = Math.round(tile.left + tile.size) - x + 'px';
            image.style.height = Math.round(tile.top + tile.size) - y + 'px';
        }
        for (const [key, image] of images) if (!used.has(key)) {
            release(image);
            images.delete(key);
        }
    }
    return { draw, clear() { for (const image of images.values()) release(image); images.clear(); } };
}

export function attachTiles(host: HTMLElement, provider: Tiles, context: MapContext, paint?: (view: MapView, size: MapSize) => void): MapLayer {
    const doc = host.ownerDocument;
    const limit = provider === 'openstreetmap' ? 19 : provider.maxZoom ?? 19;
    const max = Number.isFinite(limit) ? Math.min(24, Math.max(0, Math.floor(limit))) : 19;
    const tiles = tileLayer(host, provider, context);
    const markers = new Map<string, HTMLButtonElement>();
    let data: readonly MapPoint[] | undefined;
    let pins: Pin[] = [];
    let index = new Map<string, Pin>();
    let selected = '';
    let size = { width: host.clientWidth, height: host.clientHeight };
    let view = fitMap(pins, size, max);
    let fitted = true;
    let frame = 0;
    let visible = typeof IntersectionObserver === 'undefined';

    host.tabIndex = 0;
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', text('map'));
    host.setAttribute('data-tiles', '');
    function draw() {
        frame = 0;
        if (!visible || context.signal.aborted || !size.width || !size.height) return;
        try {
            tiles.draw(mapTiles(view, size));
            paint?.(view, size);
        } catch (error) {
            context.fail(error);
            return;
        }
        const used = new Set<string>();
        for (const group of pinGroups(pins, view, size, selected)) {
            const pin = index.get(group.id)!;
            used.add(pin.id);
            let node = markers.get(pin.id);
            if (!node) {
                node = doc.createElement('button');
                node.type = 'button';
                node.dataset.marker = pin.id;
                markers.set(pin.id, node);
                host.append(node);
            }
            const clustered = group.count > 1;
            const label = clustered ? text('places') + ' · ' + group.count + ' · ' + pin.label : pin.number + ' · ' + pin.label;
            const caption = String(clustered ? group.count : pin.number);
            if (node.textContent !== caption) node.textContent = caption;
            node.toggleAttribute('data-cluster', clustered);
            node.setAttribute('aria-pressed', String(selected === pin.id));
            node.setAttribute('aria-label', label);
            node.title = label;
            node.style.transform = 'translate(' + Math.round(group.x) + 'px,' + Math.round(group.y) + 'px) translate(-50%,-50%)';
        }
        for (const [id, node] of markers) if (!used.has(id)) {
            if (doc.activeElement === node) host.focus({ preventScroll: true });
            node.remove();
            markers.delete(id);
        }
    }
    function schedule() {
        if (visible && !frame && !context.signal.aborted) frame = requestAnimationFrame(draw);
    }
    function fit() {
        fitted = true;
        view = fitMap(pins, size, max);
        schedule();
    }
    function centre(pin: Pin) {
        fitted = false;
        view = { x: pin.x, y: pin.y, zoom: view.zoom };
        schedule();
    }
    function pan(x: number, y: number) {
        fitted = false;
        view = panBy(view, x, y);
        schedule();
    }
    function zoom(factor: number, at: Point = { x: size.width / 2, y: size.height / 2 }) {
        fitted = false;
        view = zoomAt(view, size, factor, at, max);
        schedule();
    }
    host.addEventListener('click', e => {
        const node = (e.target as Element).closest<HTMLButtonElement>('[data-marker]');
        const point = node && index.get(node.dataset.marker!);
        if (!point) return;
        if (node.hasAttribute('data-cluster') && view.zoom < max) {
            centre(point);
            zoom(2);
        } else context.select(point.id);
    }, { signal: context.signal });

    const unbind = navigation(host, context.signal, pan, zoom, fit);
    const viewport = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        schedule();
    });
    viewport?.observe(host);
    const observer = new ResizeObserver(entries => {
        const { width, height } = entries[0].contentRect;
        size = { width, height };
        if (fitted) fit();
        else schedule();
    });
    observer.observe(host);
    return {
        update(items, id) {
            if (items !== data) {
                data = items;
                pins = items.map(item => ({ ...item, ...project(item) }));
                index = new Map(pins.map(pin => [pin.id, pin]));
                if (fitted) fit();
            }
            const point = selected === id ? undefined : index.get(id);
            selected = id;
            if (point) {
                const { x, y } = screenPoint(point, view, size);
                if (x < 24 || x > size.width - 24 || y < 24 || y > size.height - 24) centre(point);
            }
            schedule();
        },
        reveal(id) {
            const point = index.get(id);
            if (point) centre(point);
        },
        fit, zoom,
        dispose() {
            if (frame) cancelAnimationFrame(frame);
            viewport?.disconnect();
            observer.disconnect();
            unbind();
            tiles.clear();
            markers.clear();
            host.replaceChildren();
        },
    };
}
