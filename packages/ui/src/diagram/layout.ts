import type { DiagramEditor } from './editor';
import type { inspect } from './schema';
import type { DiagramDocument, DiagramGroup, DiagramLink, DiagramNode } from './document';

export interface Changes {
    nodes: DiagramNode[];
    links: DiagramLink[];
    groups: DiagramGroup[];
    /** Optional metadata accompanying a pasted selection. Called on an unpublished document. */
    layers?(doc: DiagramDocument, forward: boolean, index: ReturnType<typeof inspect>['layers']): void;
}

// Keep the optional transfer commands out of the editor's public object. Sessions belong
// to the document signal. A surface retains only the current layout token across moves.
interface Session {
    layout: object;
    validatePaste?(nodes: readonly DiagramNode[]): void;
    fragment(): Changes | undefined;
    graph(): ReturnType<typeof inspect>;
    fresh(): string;
    allowed(item: DiagramGroup): boolean;
    insert(changes: Changes, next: readonly string[]): boolean;
    record(edit: (doc: DiagramDocument, forward: boolean) => DiagramDocument, next: readonly string[], kind: 'shape'): boolean;
    clone(source: Changes, dx: number, dy: number, selected: readonly string[]): boolean;
}

export const sessions = new WeakMap<DiagramEditor['document'], Session>();
