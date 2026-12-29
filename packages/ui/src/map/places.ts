/** Coordinates in decimal degrees. A record without a valid pair still belongs in the list. */
export type MapLocation = {
    id: string;
    label: string;
    description?: string;
    lat?: number;
    lng?: number;
};

export type MapPoint = { id: string; label: string; lat: number; lng: number; number: number };

export interface MapLayer {
    /** Called with the latest places and selection, including changes made during loading. */
    update(items: readonly MapPoint[], selected: string): void;
    /** Bring a list choice into view, including when it was already selected. */
    reveal?(id: string): void;
    fit?(): void;
    zoom?(factor: number): void;
    dispose(): void;
}

export interface MapContext {
    signal: AbortSignal;
    select(id: string): void;
    fail(error: unknown): void;
}

type Credit = {
    /** Name of the provider shown before the user chooses to load it. */
    name: string;
    /** Visible credit. The provider can also supply attribution inside its own map. */
    attribution: string;
    /** Optional HTTPS attribution link. */
    href?: string;
};

/** Provide XYZ tiles in Web Mercator or mount an application-owned map in the supplied element. */
export type MapProvider = 'openstreetmap' | (Credit & {
    tile(z: number, x: number, y: number): string;
    maxZoom?: number;
}) | (Credit & {
    connect(host: HTMLElement, context: MapContext): MapLayer | Promise<MapLayer>;
});

export function places(items: readonly MapLocation[]) {
    const ids = new Set<string>();
    const rows: { item: MapLocation; located: boolean; number: number }[] = [];
    for (const item of items) {
        if (typeof item?.id !== 'string' || !item.id.trim() || ids.has(item.id)
            || typeof item.label !== 'string' || !item.label.trim()) continue;
        ids.add(item.id);
        const { lat, lng } = item;
        const located = typeof lat === 'number' && Math.abs(lat) <= 90 && typeof lng === 'number' && Math.abs(lng) <= 180;
        rows.push({ item, located, number: rows.length + 1 });
    }
    return rows;
}

export function credit(provider: MapProvider | null) {
    if (provider === 'openstreetmap') {
        return { name: 'OpenStreetMap', attribution: '© OpenStreetMap contributors', href: 'https://www.openstreetmap.org/copyright' };
    }
    if (!provider || typeof provider !== 'object' || !provider.name || !provider.attribution) return null;
    return { name: provider.name, attribution: provider.attribution, href: /^https:\/\//i.test(provider.href ?? '') ? provider.href : undefined };
}
