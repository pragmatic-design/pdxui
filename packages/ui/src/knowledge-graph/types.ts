import type { DataSource } from '@pdxui/core';

type KnowledgeRecord = {
    readonly id: string;
    readonly weight?: number;
    /** Milliseconds since the Unix epoch. */
    readonly timestamp?: number;
    /** Displayable source name. Never fetched by the graph. */
    readonly origin?: string;
    readonly metadata?: Readonly<Record<string, unknown>>;
};

export type KnowledgeNode = KnowledgeRecord & {
    readonly label: string;
    readonly type?: string;
    readonly group?: string;
    /** Optional spatial marker. Map, list and search continue to use the same label and type. */
    readonly appearance3d?: {
        /** Six hexadecimal digits after #. Invalid values fall back to the group colour. */
        readonly color?: string;
        /** Radius in CSS pixels, clamped to 3–16. */
        readonly radius?: number;
        readonly shape?: 'sphere' | 'diamond' | 'square' | 'point' | 'star' | 'glow';
    };
};

export type KnowledgeLink = KnowledgeRecord & {
    readonly from: string;
    readonly to: string;
    readonly label?: string;
    /** Defaults to an explicit link. */
    readonly kind?: 'link' | 'similarity' | 'provenance';
    /** Defaults to true. A symmetric relationship is traversable in either direction. */
    readonly directed?: boolean;
};

export interface KnowledgeBatch {
    readonly nodes?: readonly KnowledgeNode[];
    readonly links?: readonly KnowledgeLink[];
}

export interface KnowledgePatch extends KnowledgeBatch {
    readonly removeNodes?: readonly string[];
    readonly removeLinks?: readonly string[];
}

export interface KnowledgeOptions extends KnowledgeBatch {
    /** Evaluated at ingestion. Replace the snapshot on a change of access policy. */
    allowNode?(node: KnowledgeNode): boolean;
    allowLink?(link: KnowledgeLink): boolean;
}

export interface KnowledgeFilter {
    types?: readonly string[];
    groups?: readonly string[];
    kinds?: readonly NonNullable<KnowledgeLink['kind']>[];
    /** Inclusive node times. An undated node is excluded when a bound is set. */
    since?: number;
    until?: number;
    /** Traversal direction relative to the starting node. Defaults to both. */
    direction?: 'out' | 'in' | 'both';
    depth?: number;
}

export interface KnowledgeViewOptions extends KnowledgeFilter {
    /** Omit to explore all matches. With focus, the default depth is one. */
    focus?: string;
    maxNodes?: number;
    maxLinks?: number;
}

export interface KnowledgeRoute {
    nodes: KnowledgeNode[];
    links: KnowledgeLink[];
}

export interface KnowledgeView extends KnowledgeRoute {
    /** At least one matching node or connection exceeded the drawing budget. */
    truncated: boolean;
}

export type KnowledgeLoader = (id: string, signal: AbortSignal) => Promise<KnowledgeBatch>;
export type KnowledgeSource<T> = readonly T[] | Pick<DataSource<T>, 'data'>;

/** An optional drawing mode. Only opened after switching to the scene view. */
export interface KnowledgeProjection {
    label: string;
    unavailable: string;
    load(): Promise<{
        attachNoteMap(host: HTMLElement, label: string, choose: (id: string) => void, fail: (error: unknown) => void): {
            update(data: KnowledgeRoute, focus?: string, reset?: boolean): void;
            highlight(selected: string | null, route: KnowledgeRoute | null): void;
            fit(): void;
            zoom(factor: number): void;
            centre(id: string): void;
            dispose(): void;
        };
    }>;
}
