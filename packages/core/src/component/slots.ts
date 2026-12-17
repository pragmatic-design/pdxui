// Slot projection (light DOM), as a feature of a component's definition (#1246): a component whose
// template renders a <slot> places its host's children there, and one whose template renders none
// carries none of this. The capture of the host's children, the dispose of the ones not projected and
// their restore on a destroying disconnect are every component's, and stay in PdxElement.

import { slotsIn } from './element';
import type { PdxElement } from './element';
import { watchPartNodes, unwatchPartNodes } from '../renderer/part-nodes';
import { setProjectedResolver } from '../renderer/projected';

/** What `PdxElement` asks of the projection: its class's `static slotProjection`. */
export interface SlotProjection {
    /** Every <slot> in a rendered template, the root included: the slots the template rendered. */
    find(content: Node | null): Element[];
    /** Replace the host's own <slot> placeholders with its captured children. */
    project(host: PdxElement): void;
    /** Place a child added to the host after the mount into its empty slot. */
    watch(host: PdxElement): void;
    /** The light children a destroying disconnect puts back, `kept` with what the host's blocks drew. */
    restore?(host: PdxElement, kept: Node[]): Node[];
}

/** One block a consumer wrote among a host's children (slot-blocks.ts): its markers, and its slot. */
export interface Unit {
    host: PdxElement;
    start: Node;
    end: Node;
    /** The slot it is in, '' the default; null while it waits, drawn nowhere. */
    slot: string | null;
}

/** A block found among a host's captured children, with the nodes it holds. */
export interface FoundBlock { unit: Unit; nodes: Node[] }

/**
 * The projection of the blocks a consumer wrote among a component's children (#1957), installed by
 * slot-blocks.ts the first time compiled code hands it one: an app that writes none carries none of it.
 */
interface BlockProjection {
    /** The captured children in order, each block as one unit, `unit.slot` the slot its first element names. */
    take(host: PdxElement, children: Node[]): (Node | FoundBlock)[];
    /** Keep the units once projected; the ones left unplaced wait. `anchors`: the slots' places by name. */
    hold(host: PdxElement, found: FoundBlock[], anchors: Map<string, Node>): void;
    /** The light children a destroying disconnect puts back. */
    restore(host: PdxElement, kept: Node[]): Node[];
}
let blocks: BlockProjection | null = null;

/** Install the projection of consumer blocks (slot-blocks.ts). */
export function setBlockProjection(projection: BlockProjection): void { blocks = projection; }

/**
 * The children a host up the tree from `marker` projected that are in `range`, or inside one of its
 * nodes: the author's, which an error boundary keeps when it clears its range (#1365).
 */
function lightChildrenIn(marker: Node, range: Node[]): Node[] {
    const out: Node[] = [];
    for (let p = marker.parentNode; p; p = p.parentNode) {
        const light = (p as Partial<PdxElement>)._lightChildren;
        if (!light) continue;
        for (const child of light) if (range.some((n) => n === child || n.contains(child))) out.push(child);
    }
    return out;
}

// Set the first time a component projects, not at load: the module stays free of load-time effects.
let resolverSet = false;

/**
 * Let a boundary find the host's own children in what it clears (renderer/projected.ts). Called the
 * first time a component projects, and by hydration (hydrate/host.ts): a hydrated host's children are
 * where the server wrote them, so it never projects, and a page whose hosts were all hydrated would
 * leave the resolver unset — a Retry would render a bare <slot> (#1594).
 */
export function installProjectedResolver(): void {
    if (!resolverSet) { setProjectedResolver(lightChildrenIn); resolverSet = true; }
}

/** Replace <slot> placeholders with projected children. */
function projectSlots(host: PdxElement): void {
    if (host._projectedChildren.length === 0) return;
    installProjectedResolver();

    // Only the slots OUR template rendered (captured from body() before it was inserted — see
    // connectedCallback). `querySelectorAll` does not stop at component boundaries: an empty
    // <pdx-alert-dialog> in this template keeps its own <slot>, and this component's children
    // would be projected into it — the dialog would hold a copy of the screen hosting it.
    // "No component between the slot and the host" is not the test either: a slot this template
    // passes into a child (`<inner><slot></slot></inner>`) is ours and sits inside `inner`.
    const slots = host._ownSlots.filter(s => host.contains(s));
    if (slots.length === 0) { host._disposeUnprojected(); return; }

    // Group projected children by slot name, '' the default. A consumer's block is one unit, in the
    // slot its first element names (slot-blocks.ts); one with no element yet waits for its first.
    const groups = new Map<string, Node[]>();
    const found: FoundBlock[] = [];
    for (const item of blocks ? blocks.take(host, host._projectedChildren) : host._projectedChildren) {
        let name: string;
        let nodes: readonly Node[];
        if (item instanceof Node) {
            name = (item instanceof Element ? item.getAttribute('slot') : null) ?? '';
            nodes = [item];
        } else {
            found.push(item);
            if (item.unit.slot === null) continue;
            name = item.unit.slot;
            nodes = item.nodes;
        }
        let group = groups.get(name);
        if (!group) groups.set(name, group = []);
        group.push(...nodes);
    }

    // Replace each <slot> with matching projected content. A host holding a block keeps a comment
    // where a filled slot was, and the empty slots as they are: the places a block drawn later goes.
    const anchors = new Map<string, Node>();
    for (const slot of Array.from(slots)) {
        const name = slot.getAttribute('name') ?? '';
        const content = groups.get(name);

        if (content && content.length > 0) {
            const parent = slot.parentNode!;
            for (const n of content) parent.insertBefore(n, slot);
            if (found.length === 0) { parent.removeChild(slot); continue; }
            const mark = (host.ownerDocument ?? document).createComment(name ? `slot:${name}` : 'slot');
            parent.replaceChild(mark, slot);
            anchors.set(name, mark);
        } else {
            // If no projected content, leave <slot> default content
            anchors.set(name, slot);
        }
    }
    if (found.length > 0) blocks!.hold(host, found, anchors);

    host._disposeUnprojected();
}

/** True when `node` is rendered by THIS component — no other custom element sits between it
 *  and the host. Slot lookups must not cross a component boundary: a nested component's
 *  <slot> belongs to that component, and filling it from out here steals its children. */
function ownsNode(host: PdxElement, node: Node): boolean {
    let p = node.parentNode;
    while (p && p !== host) {
        if (p instanceof Element && p.tagName.includes('-')) return false;
        p = p.parentNode;
    }
    return p === host;
}

/** Some frameworks (e.g. Angular, which bootstraps async via zone.js) append
 *  light-DOM children AFTER connectedCallback — i.e. after the projection already
 *  ran with no children, leaving empty <slot>s. Observe the host and relocate any
 *  late-added direct child into its matching EMPTY slot. No-op when every slot is
 *  already filled (the common case: children present at connect → slots removed). */
function watchLateSlots(host: PdxElement): void {
    // Only OUR slots. `querySelectorAll` does not stop at component boundaries, so a nested
    // component's own empty <slot> would arm this observer on the outer host and then attract
    // its children — the outer component filling a slot it does not own.
    const ownSlots = (): Element[] => Array.from(host.querySelectorAll('slot'))
        .filter(s => ownsNode(host, s));
    const hasEmpty = ownSlots().some(s => s.childNodes.length === 0);
    if (!hasEmpty) return;
    const relocate = (node: Node): void => {
        const slotName = node instanceof Element ? node.getAttribute('slot') : null;
        const mine = ownSlots();
        const slot = (slotName
            ? mine.find(s => s.getAttribute('name') === slotName)
            : mine.find(s => !s.hasAttribute('name')) ?? mine[0]) ?? null;
        if (!slot || !slot.parentNode || slot.childNodes.length !== 0) return;
        // A node can never be inserted before a slot it CONTAINS — `insertBefore(ancestor,
        // descendant)` throws HierarchyRequestError, uncaught, from inside the observer. The
        // own-slot filter above already rules this out for nested components, but the
        // invariant is worth stating where the insertion happens: it holds for any shape.
        if (node.contains(slot)) return;
        // Already where it belongs → do NOTHING. Moving a node that is already before
        // its slot is a no-op for the DOM but still emits a childList record, which
        // brings us straight back here: infinite relocation, starved microtask queue,
        // frozen page. It only bites when the slot is a DIRECT child of the host (then
        // the relocated node keeps `parentNode === host` and stays in scope) — which is
        // the shape of any component whose render is just `<slot></slot>` and that
        // appends its own UI onto the host, e.g. pdx-rich-text's toolbar + editor.
        // The same-parent test is not redundant: `compareDocumentPosition` on a node in a
        // different tree returns DISCONNECTED plus an ARBITRARY (but self-consistent)
        // PRECEDING/FOLLOWING, so position alone could skip a relocation that must happen.
        // Same parent ⇒ same tree ⇒ the ordering bit is meaningful.
        if (node.parentNode === slot.parentNode
            && (slot.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING)) return;
        // Insert BEFORE the slot (not inside) — keeps default content out, allows multiple.
        slot.parentNode.insertBefore(node, slot);
        if (!host._lightChildren.includes(node)) host._lightChildren.push(node);
    };
    // The nodes template parts placed on this host since the last batch of records.
    const placed = watchPartNodes(host);
    const obs = new MutationObserver((records) => {
        for (const r of records) {
            for (const node of Array.from(r.addedNodes)) {
                // A node a template part placed — this component's own redraw, most often — is
                // where its template wants it: only foreign late children go to the slot. Moving
                // a redraw into a hidden slot, with a redraw following it, freezes the page.
                if (node.parentNode === host && !placed.has(node)) relocate(node);
            }
        }
        placed.clear();
    });
    obs.observe(host, { childList: true });
    host._disposers.push(() => { obs.disconnect(); unwatchPartNodes(host); });
}

/** The projection a component whose template renders a <slot> is defined with. */
export const slotProjection: SlotProjection = {
    find: slotsIn, project: projectSlots, watch: watchLateSlots,
    restore: (host, kept) => blocks ? blocks.restore(host, kept) : kept,
};
