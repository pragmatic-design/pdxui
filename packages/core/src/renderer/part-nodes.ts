// Part nodes — the nodes a template part places after its template was rendered: a reactive part's
// redraw, the branch of a when/match, a list's items, a scoped slot, a deferred or dynamic block.
//
// A component's late-slot watcher (PdxElement._watchLateSlots) moves the children added to its host
// after mount into its empty <slot>: that is for foreign DOM, a framework or a parser appending late.
// Unmarked, it cannot tell those from the nodes its own template redraws on the host, and moves them
// too — into a hidden slot, and in Chromium a redraw that follows them freezes the page. A node a
// part placed is where its template wants it.
//
// Only that watcher asks, only about the nodes placed directly on its host, and only about those
// placed since its last batch of records. So a watching host collects exactly those, and the watcher
// empties the set at every batch; a node placed anywhere else is left as it was. Two marks were
// measured and dropped: a WeakSet of every node a part ever placed is a hash table V8 sizes to the
// nodes created between two full collections and never shrinks (a page mounted and destroyed 100
// times grew the heap 14–20%, #243, `packages/showcase/tests/scenario-memory.spec.ts`); a symbol
// property on every placed node cost select1k 0.3 ms, 1.30 → 1.65, under a 4x CPU throttle (#734).

const watched = new WeakMap<Node, Set<Node>>();
/** Hosts watching now: while none is, a placement does not even look a host up. */
let watching = 0;

/**
 * Start collecting the nodes parts place directly on `host`. The caller empties the set after each
 * batch of mutation records it reads, and stops with `unwatchPartNodes` when its observer does.
 */
export function watchPartNodes(host: Node): Set<Node> {
    let placed = watched.get(host);
    if (!placed) { placed = new Set(); watched.set(host, placed); watching++; }
    return placed;
}

/** Stop collecting for `host` (see watchPartNodes). */
export function unwatchPartNodes(host: Node): void {
    if (watched.delete(host)) watching--;
}

/**
 * Where a block a consumer wrote among a component's children puts what it draws (#1957): given the
 * block's end marker and the nodes about to go before it, the parent they go into — the block moved
 * first to the slot they name (component/slot-blocks.ts). Set by the first component that projects
 * such a block; `routedBlocks` counts the blocks it holds, so that while it holds none a placement
 * does not even look one up.
 */
type BlockRouter = (parent: Node, nodes: readonly Node[], before: Node) => Node;
let blockRouter: BlockRouter | null = null;
let routedBlocks = 0;

/** Install the router of consumer blocks in slots (component/slot-blocks.ts). */
export function setBlockRouter(router: BlockRouter): void { blockRouter = router; }

/** Count `delta` blocks more (or fewer) for the router to look at. */
export function countRoutedBlocks(delta: number): void { routedBlocks += delta; }

/** Insert `node` before `before` on behalf of a template part, and remember that a part placed it. */
export function placePartNode(parent: Node, node: Node, before: Node | null): void {
    if (routedBlocks !== 0 && before !== null) parent = blockRouter!(parent, [node], before);
    if (watching !== 0) watched.get(parent)?.add(node);
    parent.insertBefore(node, before);
}

// A retained keyed row can contain mounted components at any depth. Only a
// disconnect during the synchronous DOM operation needs to check ancestry.
// Save the outer row too: custom element reactions can reorder another list.
let movingRow: Node | null = null;
export function inMovingRow(node: Node): boolean {
    return !!movingRow?.contains(node);
}

/** Only keyed reorders need the focus and selection path. A newly placed part
 * never pays for a move. The list reads its active element once per reorder. */
export function moveListNode(parent: Node, node: Node, before: Node | null, active: Element | null): void {
    if (routedBlocks !== 0 && before !== null) parent = blockRouter!(parent, [node], before);
    if (watching !== 0) watched.get(parent)?.add(node);
    if (active && !node.contains(active)) active = null;
    // Even an atomic move can collapse a selection in a focused text input.
    const root = active?.getRootNode() as Document | ShadowRoot | undefined;
    const input = active?.localName === 'input' || active?.localName === 'textarea'
        ? active as HTMLInputElement | HTMLTextAreaElement : null;
    const start = input?.selectionStart;
    const end = input?.selectionEnd;
    const direction = input?.selectionDirection;
    const previous = movingRow;
    movingRow = node.parentNode === parent ? node : null;
    try {
        if (active && movingRow && 'moveBefore' in parent && typeof parent.moveBefore === 'function') {
            parent.moveBefore(node, before);
        } else {
            parent.insertBefore(node, before);
        }
    } finally {
        movingRow = previous;
    }
    if (!active || !root) return;
    if ('focus' in active && typeof active.focus === 'function'
        && (!root.activeElement || root.activeElement === node.ownerDocument?.body)) {
        active.focus({ preventScroll: true });
    }
    if (input && start != null && end != null && root.activeElement === input) {
        input.setSelectionRange(start, end, direction ?? undefined);
    }
}

/**
 * Insert `nodes` before `before` in ONE operation — a fragment — each remembered as placed by a part.
 * A list appending a thousand rows does one insertion, not a thousand (#118).
 */
export function placePartNodes(parent: Node, nodes: readonly Node[], before: Node | null): void {
    if (nodes.length === 1) { placePartNode(parent, nodes[0], before); return; }
    if (routedBlocks !== 0 && before !== null) parent = blockRouter!(parent, nodes, before);
    const placed = watching !== 0 ? watched.get(parent) : undefined;
    const frag = (parent.ownerDocument ?? document).createDocumentFragment();
    for (let i = 0; i < nodes.length; i++) { placed?.add(nodes[i]); frag.appendChild(nodes[i]); }
    parent.insertBefore(frag, before);
}
